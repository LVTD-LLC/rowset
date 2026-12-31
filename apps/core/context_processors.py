import hashlib
import hmac
import re

from allauth.socialaccount.models import SocialApp
from django.conf import settings
from django.db.models import Prefetch

from apps.core.choices import ProfileStates
from apps.core.openai_ads import REGISTRATION_COMPLETED_SESSION_KEY
from apps.datasets.models import Dataset, Project, ProjectSection
from rowset.traffic import classify_traffic
from rowset.utils import get_rowset_logger

logger = get_rowset_logger(__name__)

POSTHOG_PAGEVIEW_GROUPS = {
    "account_confirm_email": "auth",
    "account_login": "auth",
    "account_reset_password": "auth",
    "account_reset_password_done": "auth",
    "account_reset_password_from_key": "auth",
    "account_reset_password_from_key_done": "auth",
    "account_signup": "auth",
    "account_signup_by_passkey": "auth",
    "blog_post": "blog",
    "blog_posts": "blog",
    "changelog": "marketing",
    "comparison_page": "marketing",
    "csv_compare": "marketing",
    "csv_merger": "marketing",
    "csv_validator": "marketing",
    "docs_home": "docs",
    "docs_page": "docs",
    "landing": "marketing",
    "pricing": "marketing",
    "privacy_policy": "marketing",
    "public_dataset": "public_dataset",
    "public_dataset_row_detail": "public_dataset",
    "socialaccount_login": "auth",
    "terms_of_service": "marketing",
    "tools": "marketing",
    "use_case_page": "marketing",
    "use_cases": "marketing",
    "uses": "marketing",
}
POSTHOG_ROUTE_PARAMETER_PATTERN = re.compile(r"<(?:[^:>]+:)?([^>]+)>")
POSTHOG_PUBLIC_CONTENT_ROUTES = {
    "blog_post": "/blog/",
    "comparison_page": "/vs/",
    "docs_page": "/docs/",
    "use_case_page": "/use-cases/",
}


def app_navigation(request):
    """Return the authenticated project tree used by the shared app shell."""
    if not request.user.is_authenticated or not hasattr(request.user, "profile"):
        return {
            "app_navigation_projects": [],
            "show_trial_rewards_link": False,
        }

    profile = request.user.profile

    active_sections = ProjectSection.objects.filter(archived_at__isnull=True).order_by("name", "id")
    active_datasets = Dataset.objects.filter(archived_at__isnull=True).order_by("name", "id")
    projects = list(
        Project.objects.filter(
            profile=profile,
            archived_at__isnull=True,
        )
        .prefetch_related(
            Prefetch("sections", queryset=active_sections, to_attr="navigation_sections"),
            Prefetch("datasets", queryset=active_datasets, to_attr="navigation_datasets"),
        )
        .order_by("name", "id")
    )

    for project in projects:
        datasets_by_section_id = {}
        project.navigation_unsectioned_datasets = []
        project.navigation_is_current = request.path == project.get_absolute_url()
        active_section_ids = {section.id for section in project.navigation_sections}
        for dataset in project.navigation_datasets:
            dataset.navigation_is_current = request.path == dataset.get_absolute_url()
            project.navigation_is_current = (
                project.navigation_is_current or dataset.navigation_is_current
            )
            if dataset.section_id in active_section_ids:
                datasets_by_section_id.setdefault(dataset.section_id, []).append(dataset)
            else:
                project.navigation_unsectioned_datasets.append(dataset)
        for section in project.navigation_sections:
            section.navigation_datasets = datasets_by_section_id.get(section.id, [])
            section.navigation_is_current = any(
                dataset.navigation_is_current for dataset in section.navigation_datasets
            )

    return {
        "app_navigation_projects": projects,
        "app_navigation_unassigned_datasets": list(
            active_datasets.filter(profile=profile, project__isnull=True)
        ),
        "show_trial_rewards_link": bool(
            profile.trial_started_at
            and profile.setup_completed_at
            and not profile.has_active_subscription
        ),
    }


def current_state(request):
    if request.user.is_authenticated:
        return {"current_state": request.user.profile.current_state}
    return {"current_state": ProfileStates.STRANGER}


def pro_subscription_status(request):
    """
    Adds a 'has_pro_subscription' variable to the context.
    This variable is True if the user has an active pro subscription, False otherwise.
    """
    if request.user.is_authenticated and hasattr(request.user, "profile"):
        return {"has_pro_subscription": request.user.profile.has_active_subscription}
    return {"has_pro_subscription": False}


def posthog_api_key(request):
    resolver_match = getattr(request, "resolver_match", None)
    content_group = POSTHOG_PAGEVIEW_GROUPS.get(
        getattr(resolver_match, "url_name", None),
        "",
    )
    route = getattr(resolver_match, "route", "") if content_group else ""
    normalized_route = (
        f"/{POSTHOG_ROUTE_PARAMETER_PATTERN.sub(r':\1', route).lstrip('/')}"
        if content_group
        else ""
    )
    # Only successful public content loaders may supply a concrete page path.
    # Never derive it from request.path: unknown slugs and private routes can
    # contain user data, while these paths come from validated published content.
    # fullmatch consumes the entire path, rejecting traversal and query suffixes.
    public_prefix = POSTHOG_PUBLIC_CONTENT_ROUTES.get(getattr(resolver_match, "url_name", None))
    public_path = getattr(request, "_rowset_public_page_path", "")
    if (
        public_prefix
        and isinstance(public_path, str)
        and re.fullmatch(re.escape(public_prefix) + r"[a-z0-9][a-z0-9-]*", public_path)
    ):
        normalized_route = public_path
    traffic_category = getattr(request, "traffic_category", None)
    if traffic_category is None:
        request_interface = "htmx" if bool(getattr(request, "htmx", False)) else "web"
        traffic_category = classify_traffic(
            request_interface=request_interface,
            user_agent=request.headers.get("User-Agent"),
        )
    public_access_state = getattr(request, "_rowset_public_access_state", "")
    content_id = getattr(request, "_rowset_public_content_id", "")
    content_surface = getattr(request, "_rowset_public_content_surface", "")
    if content_group == "public_dataset" and not (
        public_access_state == "available"
        and content_id
        and content_surface in {"preview", "row_detail"}
    ):
        normalized_route = ""
    context = {
        "posthog_api_key": settings.POSTHOG_API_KEY,
        "posthog_content_group": content_group,
        "posthog_content_id": content_id,
        "posthog_content_surface": content_surface,
        "posthog_host": settings.POSTHOG_HOST,
        "posthog_browser_host": settings.POSTHOG_BROWSER_HOST,
        "posthog_distinct_id": "",
        "posthog_environment": settings.ENVIRONMENT,
        "posthog_pageview_enabled": bool(settings.POSTHOG_API_KEY and normalized_route),
        "posthog_pageview_route": normalized_route,
        "posthog_traffic_category": traffic_category,
        "posthog_user_email": "",
    }
    if request.user.is_authenticated and hasattr(request.user, "profile"):
        context["posthog_distinct_id"] = str(request.user.profile.id)
        context["posthog_user_email"] = request.user.email
    return context


def openai_ads(request):
    session = getattr(request, "session", None)
    registration_completed = bool(
        session.pop(REGISTRATION_COMPLETED_SESSION_KEY, False) if session is not None else False
    )
    pixel_id = settings.OPENAI_ADS_PIXEL_ID
    return {
        "openai_ads_debug": bool(pixel_id and settings.ENVIRONMENT != "prod"),
        "openai_ads_pixel_id": pixel_id,
        "openai_ads_registration_completed": bool(pixel_id and registration_completed),
    }


def chatwoot_config(request):
    base_url = settings.CHATWOOT_BASE_URL.rstrip("/")
    website_token = settings.CHATWOOT_WEBSITE_TOKEN
    if not base_url or not website_token:
        return {"chatwoot": {"enabled": False}}

    config = {
        "enabled": True,
        "base_url": base_url,
        "website_token": website_token,
        "user": None,
    }

    if request.user.is_authenticated:
        identifier = str(request.user.id)
        user = {
            "identifier": identifier,
            "email": request.user.email,
            "name": request.user.get_full_name() or request.user.email,
        }
        if settings.CHATWOOT_HMAC_SECRET:
            user["identifier_hash"] = hmac.new(
                settings.CHATWOOT_HMAC_SECRET.encode(),
                identifier.encode(),
                hashlib.sha256,
            ).hexdigest()
        config["user"] = user

    return {"chatwoot": config}


def mjml_url(request):
    return {"mjml_url": settings.MJML_URL}


def available_social_providers(request):
    """
    Checks which social authentication providers are available.
    Returns a list of provider names from either SOCIALACCOUNT_PROVIDERS settings
    or SocialApp database entries, as django-allauth supports both configuration methods.
    """
    available_providers = set()

    configured_providers = getattr(settings, "SOCIALACCOUNT_PROVIDERS", {})

    available_providers.update(configured_providers.keys())

    try:
        social_apps = SocialApp.objects.all()
        for social_app in social_apps:
            available_providers.add(social_app.provider)
    except Exception as exc:
        logger.warning("Error retrieving SocialApp entries", error_type=type(exc).__name__)

    available_providers_list = sorted(list(available_providers))

    return {
        "available_social_providers": available_providers_list,
        "has_social_providers": len(available_providers_list) > 0,
    }
