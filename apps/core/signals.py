from allauth.account.signals import email_confirmed, user_signed_up
from django.contrib.auth.models import User
from django.contrib.auth.signals import user_logged_in
from django.db.models.signals import post_save
from django.dispatch import receiver

from apps.core.analytics import track_user_logged_in_event
from apps.core.choices import TrialReward
from apps.core.models import Profile, ProfileStates
from apps.core.openai_ads import mark_registration_completed
from apps.core.trials import claim_trial_reward


@receiver(post_save, sender=User)
def create_user_profile(sender, instance, created, **kwargs):
    if created:
        profile = Profile.objects.create(user=instance)
        profile.track_state_change(
            to_state=ProfileStates.SIGNED_UP,
            source_function="create_user_profile signal",
        )

    if instance.id == 1:
        # Use update() to avoid triggering the signal again
        User.objects.filter(id=1).update(is_staff=True, is_superuser=True)


@receiver(email_confirmed, dispatch_uid="rowset.claim_email_verification_trial_reward")
def claim_email_verification_trial_reward(sender, email_address, **kwargs):  # noqa: ARG001
    profile = email_address.user.profile
    if not profile.has_active_subscription:
        claim_trial_reward(profile, TrialReward.EMAIL_VERIFIED)


@receiver(user_logged_in, dispatch_uid="rowset.track_user_logged_in")
def track_user_logged_in(sender, request, user, **kwargs):
    profile = getattr(user, "profile", None)
    if profile is None:
        return
    session_id = (request.headers.get("X-PostHog-Session-ID") if request else None) or (
        request.POST.get("posthog_session_id") if request else None
    )
    backend = getattr(user, "backend", "") or ""
    track_user_logged_in_event(
        profile,
        login_method=backend.split(".")[-1],
        session_id=session_id,
    )


@receiver(user_signed_up)
def handle_user_signed_up(sender, request, user, **kwargs):
    mark_registration_completed(request)
