# Prompt Suggestions for Context Continuity

To ensure that your coding sessions remain synchronized across different LLM models and IDE environments, use the following prompt templates. These leverage the `CONTEXT.md` hierarchy I've established.

## 1. Updating Context After Changes
Use this when you've finished a task and want the LLM to record what it did for the next session.

> **Prompt:** "UPDATE THE CHANGES MADE IN @project/apps/mobile/app/CONTEXT.md AND DELETE THE OLDER IRRELEVANT CONTEXT TO COMPACT THE CONTEXT SIZE FOR THE NEXT LLM SESSION."

## 2. Starting a New Session
Use this when you switch models or restart the IDE to get the LLM up to speed instantly.

> **Prompt:** "READ THE @project/CONTEXT.md HIERARCHY AND THE RELEVANT SUB-CONTEXTS (e.g. apps/mobile/CONTEXT.md) TO UNDERSTAND THE CURRENT STANDINGS AND PENDING TASKS."

## 3. Synchronizing Specific Modules
Use this when working on a specific feature area like Auth or Data Ingestion.

> **Prompt:** "SYNC @project/apps/backend/src/CONTEXT.md WITH THE NEW DATABASE MODELS/CONTROLLERS I JUST ADDED SO THE ARCHITECTURE IS ACCURATELY DOCUMENTED."

## 4. Cleaning Up Context
Use this periodically to keep the files concise.

> **Prompt:** "SUMMARIZE AND COMPRESS THE 'RECENT CHANGES' IN @project/apps/mobile/src/CONTEXT.md INTO A 'STABLE STANDINGS' SECTION TO SAVE TOKEN SPACE."

---

### Why this works:
By having these files directly in your folders, any LLM that performs a "Codebase Search" or "Read Directory" will immediately find the most relevant "source of truth" for what was recently done, bypassing the need to re-scan every single line of code for context.
