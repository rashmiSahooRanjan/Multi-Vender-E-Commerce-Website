# AI & ML Implementation Documentation

MosaicMarket AI prioritizes **grounded, open-source, locally runnable AI** with zero mandatory paid API keys:

| Module | Endpoint | Algorithm & Grounding |
| :--- | :--- | :--- |
| Semantic Search | `POST /api/v1/ai/search` | TF-IDF + IDF weighted cosine similarity (`fastapi-tfidf-idf` / Node fallback) over live approved catalog |
| Mission Shopping Studio | `POST /api/v1/ai/mission-plan` | Intent slot extraction + budget equalizer (`economy` / `balanced` / `premium`) + live stock filtering |
| Conversational Assistant | `POST /api/v1/ai/assistant` | Retrieval-augmented query matching returning real prices, ratings, and warranties |
| AI Trust Lens | `GET /api/v1/ai/trust-lens/:id` | Aspect-based sentiment lexicon (Quality, Value, Delivery, Performance) with verified-purchase weighting & duplicate-text moderation signal |
| Comparison Engine | `POST /api/v1/ai/compare` | Deterministic multi-criteria verdict engine (Best Budget, Overall, Fastest, Eco, Warranty) |
| Smart Cart Optimizer | `POST /api/v1/ai/optimize-cart` | Category-matched alternative solver optimizing for price, speed, seller rating, or balance |
| Compatibility Checker | `POST /api/v1/ai/compatibility` | Structured `compatibilityTags` intersection — refuses to guess when specs are missing |
| Visual Product Search | `POST /api/v1/ai/visual-search` | Validated upload with PIL dominant color clustering in FastAPI (CLIP-ready adapter interface) |
| Seller Listing Assistant | `POST /api/v1/ai/seller-listing` | Multilingual draft generator (`en`, `hi`, `od`) with human review disclaimer |
| Demand Forecasting | `GET /api/v1/ai/forecast` | Exponential smoothing / moving average baseline with MAE error metric & reorder quantities |
| Delivery Intelligence | `GET /api/v1/ai/delivery-intelligence` | Workload-balanced partner scoring (online status, rating, capacity utilization) |
