from __future__ import annotations

import json
from collections.abc import Sequence

from django.templatetags.static import static
from django.urls import reverse

from rowset.utils import build_absolute_public_url

ROWSET_NAME = "Rowset"
ROWSET_DESCRIPTION = (
    "An open-source, self-hostable database for AI agents to read and update private structured "
    "records such as tasks, contacts, research, and feedback across sessions."
)
ROWSET_AUTHOR = "Rasul Kireev"


def json_ld(payload: dict | list[dict]) -> str:
    text = json.dumps(payload, ensure_ascii=False)
    return (
        text.replace("&", "\\u0026")
        .replace("<", "\\u003c")
        .replace(">", "\\u003e")
        .replace("\u2028", "\\u2028")
        .replace("\u2029", "\\u2029")
    )


def public_url(path: str) -> str:
    return build_absolute_public_url(path)


def logo_url() -> str:
    return public_url(static("vendors/images/logo.png"))


def social_card_url() -> str:
    return public_url(static("vendors/images/rowset-social-card.png"))


def organization_schema() -> dict:
    return {
        "@context": "https://schema.org",
        "@type": "Organization",
        "name": ROWSET_NAME,
        "url": public_url("/"),
        "logo": {"@type": "ImageObject", "url": logo_url()},
        "founder": {"@type": "Person", "name": ROWSET_AUTHOR},
    }


def software_application_schema() -> dict:
    return {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        "name": ROWSET_NAME,
        "applicationCategory": "DeveloperApplication",
        "operatingSystem": "Web",
        "description": ROWSET_DESCRIPTION,
        "url": public_url("/"),
        "author": {"@type": "Person", "name": ROWSET_AUTHOR},
        "publisher": {"@type": "Organization", "name": ROWSET_NAME},
        "offers": [
            {
                "@type": "Offer",
                "availability": "https://schema.org/OnlineOnly",
                "name": "Rowset 7-day trial",
                "price": "0",
                "priceCurrency": "USD",
            },
            {
                "@type": "Offer",
                "availability": "https://schema.org/OnlineOnly",
                "name": "Rowset Pro",
                "price": "50",
                "priceCurrency": "USD",
            },
        ],
    }


def web_tool_schema(*, name: str, description: str, path: str) -> dict:
    return {
        "@context": "https://schema.org",
        "@type": "WebApplication",
        "name": name,
        "description": description,
        "url": public_url(path),
        "applicationCategory": "UtilitiesApplication",
        "operatingSystem": "Any",
        "browserRequirements": "Requires JavaScript",
        "offers": {"@type": "Offer", "price": "0", "priceCurrency": "USD"},
        "publisher": {"@type": "Organization", "name": ROWSET_NAME, "url": public_url("/")},
    }


def product_schema() -> dict:
    return {
        "@context": "https://schema.org",
        "@type": "Product",
        "name": ROWSET_NAME,
        "brand": {"@type": "Brand", "name": ROWSET_NAME},
        "description": ROWSET_DESCRIPTION,
        "url": public_url(reverse("pricing")),
        "image": social_card_url(),
        "offers": [
            {
                "@type": "Offer",
                "availability": "https://schema.org/OnlineOnly",
                "name": "Rowset 7-day trial",
                "price": "0",
                "priceCurrency": "USD",
                "priceSpecification": {
                    "@type": "UnitPriceSpecification",
                    "price": "0",
                    "priceCurrency": "USD",
                    "billingDuration": "P7D",
                },
            },
            {
                "@type": "Offer",
                "availability": "https://schema.org/OnlineOnly",
                "name": "Rowset Pro",
                "price": "50",
                "priceCurrency": "USD",
                "priceSpecification": {
                    "@type": "UnitPriceSpecification",
                    "price": "50",
                    "priceCurrency": "USD",
                    "billingDuration": "P1M",
                },
            },
        ],
        "author": {"@type": "Person", "name": ROWSET_AUTHOR},
    }


def item_list_schema(
    *, name: str, description: str, path: str, items: Sequence[tuple[str, str]]
) -> dict:
    return {
        "@context": "https://schema.org",
        "@type": "ItemList",
        "name": name,
        "description": description,
        "url": public_url(path),
        "itemListElement": [
            {
                "@type": "ListItem",
                "position": index,
                "name": item_name,
                "url": public_url(item_path),
            }
            for index, (item_name, item_path) in enumerate(items, start=1)
        ],
    }


def use_case_item_list_schema(use_cases: Sequence[dict]) -> dict:
    return item_list_schema(
        name="Rowset use-case docs",
        description="Agent-managed dataset use cases for Rowset.",
        path=reverse("use_cases"),
        items=tuple(
            (
                use_case["title"],
                reverse("use_case_page", kwargs={"slug": use_case["slug"]}),
            )
            for use_case in use_cases
        ),
    )


def breadcrumb_list_schema(items: Sequence[tuple[str, str]]) -> dict:
    return {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
            {
                "@type": "ListItem",
                "position": index,
                "name": name,
                "item": public_url(path),
            }
            for index, (name, path) in enumerate(items, start=1)
        ],
    }


def faq_page_schema(faqs: Sequence[tuple[str, str]]) -> dict:
    return {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        "mainEntity": [
            {
                "@type": "Question",
                "name": question,
                "acceptedAnswer": {"@type": "Answer", "text": answer},
            }
            for question, answer in faqs
        ],
    }


def article_schema(
    *,
    headline: str,
    description: str,
    path: str,
    date_published: str | None = None,
    date_modified: str | None = None,
    article_body: str | None = None,
) -> dict:
    schema = {
        "@context": "https://schema.org",
        "@type": "Article",
        "headline": headline,
        "description": description,
        "url": public_url(path),
        "mainEntityOfPage": {"@type": "WebPage", "@id": public_url(path)},
        "author": {"@type": "Person", "name": ROWSET_AUTHOR},
        "publisher": {
            "@type": "Organization",
            "name": ROWSET_NAME,
            "logo": {"@type": "ImageObject", "url": logo_url()},
        },
    }
    if date_published:
        schema["datePublished"] = date_published
    if date_modified:
        schema["dateModified"] = date_modified
    if article_body:
        schema["articleBody"] = article_body
    return schema


def use_case_article_schema(use_case: dict) -> dict:
    return article_schema(
        headline=f"{use_case['title']} - Rowset use case",
        description=use_case["meta_description"],
        path=reverse("use_case_page", kwargs={"slug": use_case["slug"]}),
    )
