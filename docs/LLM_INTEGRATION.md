# Embedding Integration

## Architecture: "Cowork IS the LLM"

CloseDeals follows the principle that all intelligence (summarization, analysis, classification, extraction) comes from the Cowork agent (Claude), not from the server. MCP tools accept structured data and return structured data. The agent does all reasoning.

The server's only AI dependency is **text embeddings** for hybrid (vector + FTS) search.

## Configuration

### Environment Variables

```bash
# Embedding provider: 'openai' | 'runpod'
EMBEDDING_PROVIDER=openai

# OpenAI (required for embeddings)
OPENAI_API_KEY=sk-...

# RunPod (optional, self-hosted alternative)
# RUNPOD_API_KEY=your-key
# RUNPOD_EMBEDDING_ENDPOINT_ID=your-endpoint
```

## Usage

### Embeddings (for hybrid search)

```typescript
import { generateEmbedding, cosineSimilarity } from './server/services/llm';

const embedding1 = await generateEmbedding('Hello world');
const embedding2 = await generateEmbedding('Hi there');

const similarity = cosineSimilarity(embedding1, embedding2);
console.log('Similarity:', similarity); // 0.0 to 1.0
```

### How hybrid search works

1. Query text is converted to a 1536-dimensional vector via `generateEmbedding()`
2. The `hybrid_search` SQL function combines vector similarity with full-text search
3. Results are fused using Reciprocal Rank Fusion (RRF)
4. The agent receives ranked results and applies its own judgment

## What was removed

The following server-side LLM capabilities were removed in favor of agent-side intelligence:

- **Report AI commentary** - Agent writes its own analysis from structured report data
- **Custom report generation** - Agent interprets natural language queries against raw data snapshots
- **Enrichment signal extraction** - Agent analyzes raw scraped website content
- **Search result reranking** - RRF ordering replaces LLM-based relevance scoring
- **Sync completions** (`createCompletion`) - No longer used server-side
- **Batch processing** (`createBatch`) - No longer used server-side
- **Streaming** (`streamCompletion`) - No longer used server-side

The `@anthropic-ai/sdk` package was removed entirely. The server has zero Anthropic API dependencies.
