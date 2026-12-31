from allauth.account.views import SignupByPasskeyView, SignupView
from django.contrib import messages
from django.http import Http404, HttpResponse
from django.shortcuts import redirect, render
from django.urls import reverse
from django.views.decorators.http import require_GET
from django.views.decorators.vary import vary_on_headers
from django.views.generic import TemplateView

from apps.core.analytics import ROWSET_SIGNUP_COMPLETED, track_activation_event
from apps.core.attribution import (
    ANALYTICS_CONSENT_COOKIE,
    ATTRIBUTION_COOKIE,
    sync_profile_marketing_attribution,
)
from apps.core.models import Profile
from apps.pages.blog import (
    BLOG_DESCRIPTION,
    BLOG_TITLE,
    BlogPostNotFound,
    BlogPostValidationError,
    blog_index_schema,
    blog_index_url,
    blog_post_schema,
    default_blog_image_url,
    get_blog_post,
    list_blog_posts,
)
from apps.pages.blog import (
    json_ld as blog_json_ld,
)
from apps.pages.comparisons import get_comparison_page, render_comparison_markdown
from apps.pages.content import render_content_page
from apps.pages.content_search import build_public_content_search_context
from apps.pages.llms import render_llms_txt
from apps.pages.public_markdown import (
    build_ai_reader_context,
    build_public_markdown_context,
    markdown_response,
    render_blog_markdown,
    render_changelog_html,
    render_changelog_markdown,
    render_content_markdown,
    render_public_page_markdown,
)
from apps.pages.schema import (
    article_schema,
    breadcrumb_list_schema,
    faq_page_schema,
    json_ld,
    organization_schema,
    product_schema,
    software_application_schema,
    web_tool_schema,
)
from apps.pages.search import (
    NOINDEX_ROBOTS_POLICY,
    build_canonical_url,
    search_robots_policy,
)
from apps.pages.use_cases import get_use_case_pages
from rowset.utils import build_absolute_public_url, get_rowset_logger

logger = get_rowset_logger(__name__)

SOCIAL_PROOF_SITES = (
    {
        "name": "djass.dev",
        "label": "Djass",
        "icon": "vendors/images/landing/customer-icons/djass.svg",
    },
    {
        "name": "awesome.lvtd.dev",
        "label": "Awesome Repos",
        "icon": "vendors/images/landing/customer-icons/awesome.svg",
    },
    {
        "name": "builtwithdjango.com",
        "label": "Built With Django",
        "icon": "vendors/images/landing/customer-icons/builtwithdjango.png",
    },
    {
        "name": "gettjalerts.com",
        "label": "Tech Job Alerts",
        "icon": "vendors/images/landing/customer-icons/gettjalerts.png",
    },
    {
        "name": "gettalentleads.com",
        "label": "Get Talent Leads",
        "icon": "vendors/images/landing/customer-icons/gettalentleads.png",
    },
    {
        "name": "pagefresh.lvtd.dev",
        "label": "Pagefresh",
        "icon": "vendors/images/landing/customer-icons/pagefresh.svg",
    },
    {
        "name": "pgsandbox-mcp.lvtd.dev",
        "label": "PGSandbox",
        "icon": "vendors/images/landing/customer-icons/pgsandbox-mcp.svg",
    },
)


class PublicMarkdownContextMixin:
    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        context.update(build_public_markdown_context(getattr(self.request, "path", "/")))
        return context


class LandingPageView(PublicMarkdownContextMixin, TemplateView):
    template_name = "pages/landing-page.html"

    def get(self, request, *args, **kwargs):
        if request.user.is_authenticated:
            return redirect("home")
        return super().get(request, *args, **kwargs)

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)

        payment_status = self.request.GET.get("payment")
        if payment_status == "success":
            messages.success(
                self.request,
                "Thanks for subscribing, I hope you enjoy the app!",
            )
        elif payment_status == "failed":
            messages.error(self.request, "Checkout was canceled. You weren’t charged.")

        context["use_case_pages"] = get_use_case_pages()
        context["social_proof_sites"] = SOCIAL_PROOF_SITES
        context["schema_json"] = json_ld(
            [
                software_application_schema(),
                organization_schema(),
            ]
        )

        return context


class SignupTrackingMixin:
    tracking_source_name = "signup"

    def _track_signup(self):
        user = self.user
        profile = user.profile

        if self.request.COOKIES.get(ANALYTICS_CONSENT_COOKIE) == "granted":
            sync_profile_marketing_attribution(
                profile,
                self.request.COOKIES.get(ATTRIBUTION_COOKIE),
            )
        track_activation_event(
            profile,
            ROWSET_SIGNUP_COMPLETED,
            {"signup_method": self.tracking_source_name},
            source_function=f"{self.tracking_source_name} - form_valid",
        )

    def form_valid(self, form):
        response = super().form_valid(form)
        self._track_signup()
        return response


class AccountSignupView(SignupTrackingMixin, SignupView):
    template_name = "account/signup.html"
    tracking_source_name = "password"


class AccountSignupByPasskeyView(SignupTrackingMixin, SignupByPasskeyView):
    template_name = "account/signup_by_passkey.html"
    tracking_source_name = "passkey"


class PricingView(PublicMarkdownContextMixin, TemplateView):
    template_name = "pages/pricing.html"

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)

        if self.request.user.is_authenticated:
            try:
                profile = self.request.user.profile
                context["has_pro_subscription"] = profile.has_active_subscription
            except Profile.DoesNotExist:
                context["has_pro_subscription"] = False
        else:
            context["has_pro_subscription"] = False

        context["schema_json"] = json_ld(product_schema())
        return context


class BrowserToolView(PublicMarkdownContextMixin, TemplateView):
    tool_name = ""
    tool_description = ""
    tool_url_name = ""

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        path = reverse(self.tool_url_name)
        context["schema_json"] = json_ld(
            [
                web_tool_schema(
                    name=self.tool_name,
                    description=self.tool_description,
                    path=path,
                ),
                breadcrumb_list_schema(
                    (("Home", "/"), ("Free CSV tools", reverse("tools")), (self.tool_name, path))
                ),
            ]
        )
        return context


class CsvValidatorView(BrowserToolView):
    template_name = "tools/csv-validator.html"
    tool_name = "CSV validator"
    tool_description = (
        "Checks a CSV file in the browser for broken quotes, wrong column counts, "
        "repeated IDs and encoding problems, with line numbers."
    )
    tool_url_name = "csv_validator"


class CsvCompareView(BrowserToolView):
    template_name = "tools/csv-compare.html"
    tool_name = "CSV compare"
    tool_description = (
        "Compares two CSV files in the browser by ID and lists added, removed and changed rows "
        "with their old and new values."
    )
    tool_url_name = "csv_compare"


class CsvMergerView(BrowserToolView):
    template_name = "tools/csv-merger.html"
    tool_name = "CSV merger"
    tool_description = (
        "Merges CSV files into one in the browser. Matches columns by name, removes exact copies "
        "on request and lists repeated IDs with file and line."
    )
    tool_url_name = "csv_merger"


class ToolsView(PublicMarkdownContextMixin, TemplateView):
    template_name = "tools/index.html"

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        context["schema_json"] = json_ld(
            breadcrumb_list_schema((("Home", "/"), ("Free CSV tools", reverse("tools"))))
        )
        return context


class BuildVsBuyView(PublicMarkdownContextMixin, TemplateView):
    template_name = "pages/build-vs-buy.html"

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        path = reverse("build_vs_buy")
        description = (
            "Compare building a custom AI-agent data backend with self-hosting Rowset or using "
            "hosted Rowset, including scope, maintenance, control, and cost."
        )
        context["schema_json"] = json_ld(
            [
                article_schema(
                    headline="Build an AI-agent data backend or use Rowset?",
                    description=description,
                    path=path,
                    date_published="2026-08-11",
                    date_modified="2026-08-11",
                ),
                breadcrumb_list_schema((("Home", "/"), ("Build vs buy", path))),
                faq_page_schema(
                    (
                        (
                            "When does building a custom agent data backend make sense?",
                            "Build when the system itself is strategic, your requirements are "
                            "genuinely unusual, or your team wants to own every implementation "
                            "and maintenance decision.",
                        ),
                        (
                            "Can I self-host Rowset?",
                            "Yes. Rowset is open source and includes deployment paths for teams "
                            "that want to operate it on their own infrastructure.",
                        ),
                        (
                            "What does hosted Rowset cost?",
                            "Hosted Rowset includes full product access for 7 days, then costs "
                            "$50 per month.",
                        ),
                    )
                ),
            ]
        )
        return context


def docs_home_view(request):
    return redirect("docs_page", slug="quickstart", permanent=True)


def docs_page_view(request, slug):
    if slug == "database-mcp-server":
        return DatabaseMcpServerExplanationView.as_view()(request)
    return render_content_page(request, "docs", slug)


def use_cases_view(request):
    return render_content_page(request, "use-cases", "index")


def use_case_page_view(request, slug):
    return render_content_page(request, "use-cases", slug)


@require_GET
@vary_on_headers("HX-Request")
def public_content_search(request):
    context = build_public_content_search_context(request.GET.get("q", ""))
    if request.htmx:
        return render(request, "pages/partials/public_content_search_results.html", context)

    path = reverse("public_content_search")
    return render(
        request,
        "pages/public_content_search.html",
        {
            **context,
            "canonical_url": build_canonical_url(path),
            "search_robots_policy": NOINDEX_ROBOTS_POLICY,
        },
    )


def public_page_markdown(request, page_slug):
    return markdown_response(render_public_page_markdown(page_slug))


def content_page_markdown(request, section_slug, page_slug):
    return markdown_response(render_content_markdown(section_slug, page_slug))


def llms_txt(request):
    response = HttpResponse(render_llms_txt(), content_type="text/plain; charset=utf-8")
    response["Cache-Control"] = "public, max-age=300"
    return response


def changelog_view(request):
    path = reverse("changelog")
    return render(
        request,
        "pages/changelog.html",
        {
            "changelog_html": render_changelog_html(),
            "canonical_url": build_canonical_url(path),
            "docs_base_template": (
                "base_app.html" if request.user.is_authenticated else "base_landing.html"
            ),
            **build_public_markdown_context(path),
        },
    )


def changelog_markdown(request):
    return markdown_response(render_changelog_markdown())


def blog_posts_view(request):
    blog_posts = list_blog_posts(render_html=False)
    return render(
        request,
        "blog/blog_posts.html",
        {
            "blog_title": BLOG_TITLE,
            "blog_description": BLOG_DESCRIPTION,
            "blog_posts": blog_posts,
            "canonical_url": blog_index_url(),
            "og_image_url": default_blog_image_url(),
            "schema_json": blog_json_ld(blog_index_schema(blog_posts)),
            "docs_base_template": (
                "base_app.html" if request.user.is_authenticated else "base_landing.html"
            ),
            **build_public_markdown_context(reverse("blog_posts")),
        },
    )


def blog_post_view(request, slug):
    try:
        blog_post = get_blog_post(slug)
    except (BlogPostNotFound, BlogPostValidationError) as exc:
        raise Http404("Blog post not found") from exc

    path = reverse("blog_post", kwargs={"slug": blog_post.slug})
    request._rowset_public_page_path = path
    return render(
        request,
        "blog/blog_post.html",
        {
            "blog_post": blog_post,
            "canonical_url": blog_post.canonical_url,
            "search_robots_policy": search_robots_policy(blog_post.robots),
            "schema_json": blog_json_ld(blog_post_schema(blog_post)),
            "docs_base_template": (
                "base_app.html" if request.user.is_authenticated else "base_landing.html"
            ),
            **build_ai_reader_context(path),
        },
    )


def blog_post_markdown(request, slug):
    try:
        blog_post = get_blog_post(slug)
    except (BlogPostNotFound, BlogPostValidationError) as exc:
        raise Http404("Blog post not found") from exc

    return markdown_response(render_blog_markdown(blog_post))


def comparison_page_view(request, slug):
    comparison_page = get_comparison_page(slug)
    path = comparison_page.get_absolute_url()
    request._rowset_public_page_path = path
    return render(
        request,
        "pages/comparisons/comparison_page.html",
        {
            "comparison_page": comparison_page,
            "canonical_url": build_canonical_url(path),
            "docs_base_template": (
                "base_app.html" if request.user.is_authenticated else "base_landing.html"
            ),
            "schema_json": json_ld(
                [
                    article_schema(
                        headline=comparison_page.title,
                        description=comparison_page.description,
                        path=path,
                        date_published=comparison_page.published_at.isoformat(),
                        date_modified=comparison_page.updated_at.isoformat(),
                    ),
                    breadcrumb_list_schema((("Home", "/"), (comparison_page.title, path))),
                    faq_page_schema(comparison_page.faqs),
                ]
            ),
            **build_ai_reader_context(path),
        },
    )


def comparison_page_markdown(request, slug):
    return markdown_response(render_comparison_markdown(get_comparison_page(slug)))


class DatabaseMcpServerExplanationView(TemplateView):
    template_name = "pages/explanations/database-mcp-server.html"

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        path = reverse("docs_page", kwargs={"slug": "database-mcp-server"})
        self.request._rowset_public_page_path = path
        context["mcp_url"] = build_absolute_public_url("/mcp/")
        context.update(build_ai_reader_context(path))
        context["docs_base_template"] = (
            "base_app.html" if self.request.user.is_authenticated else "base_landing.html"
        )
        context["schema_json"] = json_ld(
            [
                article_schema(
                    headline="MCP Database Servers: Options by Database and When to Use Rowset",
                    description=(
                        "Find a maintained MCP server for PostgreSQL, MySQL, SQL Server, "
                        "MongoDB, or BigQuery, then compare direct database access with Rowset's "
                        "agent-managed datasets."
                    ),
                    path=path,
                    date_published="2026-07-05",
                    date_modified="2026-12-13",
                ),
                breadcrumb_list_schema(
                    (
                        ("Home", "/"),
                        ("Docs", reverse("docs_page", kwargs={"slug": "quickstart"})),
                        ("MCP database", path),
                    )
                ),
                faq_page_schema(
                    (
                        (
                            "What is database MCP?",
                            "Database MCP is a Model Context Protocol server that exposes "
                            "controlled database operations as tools an AI client can discover and "
                            "call. Depending on the server, those tools may inspect schemas, read "
                            "configured entities, run approved queries, or write records. MCP is "
                            "the access layer; the connected database remains the source of truth.",
                        ),
                        (
                            "Can MCP connect to a database?",
                            "Yes. An MCP server can hold or obtain database credentials, publish a "
                            "bounded tool surface, and translate agent tool calls into database "
                            "operations. Production setups should restrict the server identity, "
                            "exposed entities, fields, actions, query cost, and result size "
                            "instead of giving the model unrestricted credentials or SQL "
                            "execution.",
                        ),
                        (
                            "Is there an MCP server for SQL Server?",
                            "Yes. Microsoft's open-source SQL MCP Server is part of Data API "
                            "builder and supports SQL Server along with other configured backends. "
                            "It exposes role-aware entity operations through MCP, REST, and "
                            "GraphQL while keeping permissions and projections in one "
                            "configuration rather than exposing the internal schema directly.",
                        ),
                        (
                            "Which databases support MCP?",
                            "MCP itself is database-neutral. Maintained servers currently cover "
                            "PostgreSQL, MySQL, MariaDB, SQL Server, MongoDB, BigQuery, Spanner, "
                            "and other engines; Google's MCP Toolbox alone lists more than a "
                            "dozen. Verify the implementation's current connector list, "
                            "authentication model, permission controls, and maintenance status.",
                        ),
                        (
                            "Is there an official PostgreSQL MCP server?",
                            "The PostgreSQL reference server published by the MCP project is "
                            "archived. For maintained options, use Google's MCP Toolbox for "
                            "Databases, Microsoft's SQL MCP Server through Data API builder, or "
                            "the Supabase MCP server if your database runs on Supabase. Connect "
                            "any of them with a read-only database role first.",
                        ),
                    )
                ),
            ]
        )
        return context


class PrivacyPolicyView(PublicMarkdownContextMixin, TemplateView):
    template_name = "pages/privacy-policy.html"


class TermsOfServiceView(PublicMarkdownContextMixin, TemplateView):
    template_name = "pages/terms-of-service.html"


class UsesView(PublicMarkdownContextMixin, TemplateView):
    template_name = "pages/uses.html"
