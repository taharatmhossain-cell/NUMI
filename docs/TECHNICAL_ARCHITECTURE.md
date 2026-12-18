# NUMI — Technical Architecture

## Stack
- React + TypeScript + Vite
- Tailwind CSS v4
- Python 3.12 + FastAPI
- Deterministic Python maths functions
- SQLite when persistence is introduced
- Provider-independent tutor interface; demo tutor first

## Architecture
React UI → FastAPI → application services → mathematics / learning / tutoring / persistence.

The frontend handles presentation and interaction. The backend validates requests, runs calculations, builds tutor context, and later persists activity records.

## Mathematical engine
The mathematical engine is the source of truth. Validate input types and ranges, return verified results and intermediate steps, and never evaluate arbitrary user-supplied code or expressions.

## Learning engine
Start with transparent rules. Track activities attempted, correct responses, hints used, and independent successes. Do not infer a diagnosis or draw strong conclusions from one response.

## Tutor
The tutor receives the learning objective, problem, learner response, verified answer, verified steps, visual context, and requested support level. It explains verified results; it does not determine correctness.

## API plan
- GET /health
- POST /api/math/decompose
- POST /api/tutor/hint
- POST /api/tutor/explain

## Security
Keep keys on the backend, never commit secrets, validate inputs, minimise learner data, avoid sensitive logs, and use HTTPS for deployment.

## Six-day delivery
1. Foundation and shell.
2. Counters, ten frame, decomposition.
3. Tutor and verified explanations.
4. Activity records and basic recommendations.
5. Accessibility and testing.
6. Deployment, documentation, demo.
