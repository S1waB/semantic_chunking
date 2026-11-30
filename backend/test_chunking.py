import pytest
from fastapi.testclient import TestClient

from main import app
from parent_child import (
    build_parent_child_index,
    retrieve_parent_contexts,
    split_preserving_tables,
)

client = TestClient(app)

ORIGINAL_MARKDOWN = """
# Politique de Sécurité Informatique
## 1. Gestion des Mots de Passe
Les mots de passe doivent contenir au minimum 14 caractères, incluant des majuscules, des chiffres et des symboles. Le renouvellement est obligatoire tous les 90 jours pour les comptes administrateurs. En cas de compromission suspectée, la révocation est immédiate.

## 2. Accès Distant (VPN)
Tout accès depuis l'extérieur nécessite l'activation de l'authentification multifacteur (MFA) via une clé matérielle FIDO2. Les connexions depuis des réseaux publics non chiffrés sont bloquées par défaut.
"""


def test_original_main1_parent_child_and_deduplication():
    parents, children = build_parent_child_index(
        ORIGINAL_MARKDOWN,
        child_size=120,
        child_overlap=25,
        use_breadcrumb=True,
    )

    assert len(parents) == 2
    assert len(children) >= 3

    parent_ids = {p["parent_id"] for p in parents}
    for child in children:
        assert child["parent_id"] in parent_ids
        assert child["text_for_embedding"].startswith("[Politique de Sécurité Informatique > ")
        assert child["text"] in child["text_for_embedding"]
        assert not child["text"].startswith("[Politique")

    # Les 2 premiers enfants appartiennent au même parent (section 1)
    first_two = children[:2]
    assert first_two[0]["parent_id"] == first_two[1]["parent_id"]

    parent_store = {p["parent_id"]: p for p in parents}
    deduped = retrieve_parent_contexts(first_two, parent_store)
    assert len(deduped) == 1
    assert deduped[0]["parent_id"] == first_two[0]["parent_id"]


def test_markdown_table_is_never_split():
    markdown_with_table = """Introduction courte avant le tableau.

| Rôle | Longueur min | Expiration | MFA requis |
| :--- | :--- | :--- | :--- |
| Utilisateur standard | 14 caractères | 180 jours | Oui (TOTP ou FIDO2) |
| Administrateur | 20 caractères | 90 jours | Oui (FIDO2 obligatoire) |
| Compte de service | 32 caractères | Rotation auto | N/A (clé asymétrique) |

Conclusion après le tableau avec un texte suffisamment long pour être découpé si nécessaire.
"""
    chunks = split_preserving_tables(markdown_with_table, child_size=60, child_overlap=10)

    table_chunks = [c for c in chunks if "| Rôle | Longueur min |" in c]
    assert len(table_chunks) == 1
    table_chunk = table_chunks[0]
    assert "| Compte de service |" in table_chunk
    assert len(table_chunk) > 60  # dépasse child_size mais reste atomique


def test_pipe_in_prose_not_treated_as_table():
    text = "Option A | Option B est un choix simple. " * 4
    chunks = split_preserving_tables(text, child_size=60, child_overlap=10)
    assert len(chunks) > 1


def test_existing_semantic_chunk_endpoint():
    resp = client.post(
        "/api/chunk",
        json={
            "text": "Les chats dorment souvent. Les chiens aiment courir. L'informatique évolue vite.",
            "percentile_threshold": 85,
            "buffer_size": 1,
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert "chunks" in data
    assert len(data["chunks"]) >= 1


def test_fixed_chunk_endpoint():
    text = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
    resp = client.post(
        "/api/chunk/fixed",
        json={"text": text, "chunk_size": 20, "overlap": 5},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["total_chunks"] == len(data["chunks"])
    first = data["chunks"][0]
    assert first["start"] == 0
    assert first["end"] == 20
    assert first["text"] == text[0:20]
    second = data["chunks"][1]
    assert second["start"] == 15
    assert second["text"] == text[15:35]


def test_fixed_chunk_invalid_overlap_returns_422():
    resp = client.post(
        "/api/chunk/fixed",
        json={"text": "hello world", "chunk_size": 20, "overlap": 20},
    )
    assert resp.status_code == 422


def test_recursive_chunk_endpoint():
    text = "Paragraphe un assez court.\n\nParagraphe deux un peu plus long pour tester le découpage récursif."
    resp = client.post(
        "/api/chunk/recursive",
        json={"text": text, "chunk_size": 40, "overlap": 5},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["total_chunks"] >= 2
    assert all("separator_used" in c and "separator_level" in c for c in data["chunks"])


def test_parent_child_endpoint_with_and_without_breadcrumb():
    resp = client.post(
        "/api/chunk/parent-child",
        json={
            "markdown": ORIGINAL_MARKDOWN,
            "child_size": 120,
            "child_overlap": 25,
            "use_breadcrumb": False,
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["total_parents"] == 2
    for child in data["children"]:
        assert child["text"] == child["text_for_embedding"]


def test_small_to_big_retrieve_endpoint():
    resp = client.post(
        "/api/retrieve/small-to-big",
        json={
            "markdown": ORIGINAL_MARKDOWN,
            "child_size": 120,
            "child_overlap": 25,
            "use_breadcrumb": True,
            "query": "clé matérielle FIDO2 MFA VPN",
            "top_k": 3,
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert len(data["top_children"]) == 3
    scores = [c["score"] for c in data["top_children"]]
    assert scores == sorted(scores, reverse=True)
    # Déduplication : au plus total_parents parents uniques
    assert 1 <= len(data["parents"]) <= data["total_parents"]
    # Le top 1 enfant doit matcher la section VPN
    assert "VPN" in data["top_children"][0]["metadata"].get("Section", "")


def test_cors_header_for_vite_origin():
    resp = client.options(
        "/api/chunk/fixed",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "POST",
        },
    )
    assert resp.status_code == 200
    assert resp.headers.get("access-control-allow-origin") == "http://localhost:5173"
