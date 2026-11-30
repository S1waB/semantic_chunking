# Semantic Chunking Studio

Application full-stack permettant d'explorer, visualiser et comparer **4 stratégies de chunking pour le RAG** avec récupération **Small-to-Big** et embeddings `all-MiniLM-L6-v2`.

## Architecture du projet

```text
semantic_chunking/
├── backend/                  # API FastAPI + SentenceTransformers + LangChain Splitters
│   ├── main.py               # Endpoints REST, validation Pydantic, configuration CORS
│   ├── parent_child.py       # Logique pure parent-enfant, breadcrumbs, protection des tableaux Markdown
│   ├── test_chunking.py      # Suite de tests pytest
│   ├── requirements.txt
│   └── .env.example          # Exemple de configuration CORS_ORIGINS
└── frontend-vite/            # Interface React + TypeScript + Vite + Tailwind v4 + shadcn/ui
    ├── src/
    │   ├── components/       # Onglets (Fixed, Recursive, Semantic, Parent-Child), Comparatif, ThemeProvider
    │   ├── lib/api.ts        # Client API typé
    │   └── types/chunking.ts # Types des réponses API
    └── .env.example          # Exemple de configuration VITE_API_URL
```

## Fonctionnalités

1. **Taille fixe (`POST /api/chunk/fixed`)** : découpage par nombre de caractères avec `overlap` et visualisation des offsets `[start..end]` et de la zone de recouvrement.
2. **Récursif + Overlap (`POST /api/chunk/recursive`)** : découpage hiérarchique (`["\n\n", "\n", ". ", " ", ""]`) avec badge du séparateur et du niveau utilisé par chunk.
3. **Sémantique (`POST /api/chunk`)** : calcul des distances cosinus inter-phrases, graphique avec ligne de seuil dynamique, fenêtre de contexte (`buffer_size`), preset `95e percentile (cours)` et mise en évidence des phrases.
4. **Parent-Enfant & Small-to-Big (`POST /api/chunk/parent-child`, `POST /api/retrieve/small-to-big`)** :
   - Découpage par titres Markdown (`#`, `##`), enrichissement par breadcrumb `[Domaine > Section]`.
   - Protection atomique des tableaux Markdown (jamais coupés par le child splitter).
   - Vue en arbre `Parent → Enfants` colorée par parent, recherche vectorielle sur les enfants et déduplication des parents injectés au LLM (`N enfant(s) → M parent(s)`).
5. **Comparatif** : tableau synthétique comparant les 4 stratégies (granularité, coût d'indexation, précision, qualité du contexte, cas d'usage).

## Démarrage rapide

### 1. Backend (FastAPI — port `8000`)

```bash
cd backend
python -m venv .venv
# Windows PowerShell :
.venv\Scripts\Activate.ps1
# Linux / macOS :
# source .venv/bin/activate

pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

Variables d'environnement optionnelles (`backend/.env.example`) :
- `CORS_ORIGINS` (défaut : `http://localhost:3000,http://127.0.0.1:3000,http://localhost:5173,http://127.0.0.1:5173`)

### 2. Frontend (Vite — port `5173`)

```bash
cd frontend-vite
npm install
npm run dev
```

Variables d'environnement optionnelles (`frontend-vite/.env.example`) :
- `VITE_API_URL` (défaut : `http://localhost:8000`)

Ouvrir ensuite [http://localhost:5173](http://localhost:5173).

## Tests & Vérifications

- **Backend (`pytest`) :**
  ```bash
  backend\.venv\Scripts\python.exe -m pytest backend\test_chunking.py -v
  ```
- **Frontend (`TypeScript` & `Vite build`) :**
  ```bash
  cd frontend-vite
  npx tsc --noEmit -p tsconfig.app.json
  npm run build
  ```
