---
name: api-test-evidence
description: Run authorized JSON API test cases, compare actual responses to QA expectations and create offline HTML evidence with copyable PNG and cURL. Use for API test evidence, async report jobs, เก็บผลเทส API or ทำรูปหลักฐาน QA.
---

# API test evidence

Use Node.js 20+ and resolve scripts relative to this skill. Run from the user's working folder. Read README.md and examples/demo.json for the suite schema.

1. Preserve the QA IDs, titles and expected values. Identify the authorized environment, allowed writes, account scope and test fixtures. For missing prerequisites use a case with a blocked reason. Do not create synthetic failures or edit database records to satisfy prerequisites.
2. Build a private JSON suite outside the repository. Confirm identifier semantics from the API contract. Use separate cases for accepting a job, completing the job and negative validation. Capture IDs from responses and poll only known pending states. Keep related steps in one case. Never silently weaken a filename or error-code assertion.
3. Review the origin, paths, headers, body, download allowlist and redaction keys. Use API_TOKEN from the current environment. Never copy credentials into the suite. Run only requests the user authorized. A demo request uses scripts/demo.mjs and loopback only.
4. Run `node <skill-dir>/scripts/run.mjs <suite.json> <unique-output.html>`. Read the generated evidence even for exit 1 or 2. Stop on auth or configuration issues before rerunning writes. Avoid replaying POSTs to recover a pending job.
5. Verify the HTML offline, inspect sensitive fields, case counts and a PNG. Report observed outcomes, exact mismatches and blocked prerequisites. Distinguish an accepted request from a completed job, and a file signature from verified document contents. Label simulated data. Keep reports private unless separately authorized for sharing.
