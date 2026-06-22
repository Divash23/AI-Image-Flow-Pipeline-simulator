#!/usr/bin/env node
/**
 * generate-release.js
 *
 * Generates version.json for a frontend release.
 * Runs in the frontend repo CI pipeline before docker build.
 *
 * Usage:
 *   GEMINI_API_KEY=<key> node scripts/generate-release.js
 *   node scripts/generate-release.js   # runs without Gemini if key is not set
 */

import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const ROOT = path.resolve(__dirname, '..');
const VERSION_OUT = path.join(ROOT, 'version.json');

const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite';

function run(cmd) {
  try {
    return execSync(cmd, { cwd: ROOT, encoding: 'utf8' }).trim();
  } catch {
    return '';
  }
}

function getLastTag() {
  const tags = run('git tag --sort=-version:refname');
  if (!tags) {
    return null;
  }
  const list = tags.split('\n').map(t => t.trim()).filter(Boolean);
  const currentTag = run(
    'git describe --exact-match --tags HEAD 2>/dev/null || true'
  );
  if (currentTag && list[0] === currentTag) {
    return list[1] || null;
  }
  return list[0] || null;
}

function collectCommits(range) {
  const log = run(
    `git log ${range} --oneline --no-merges 2>/dev/null || git log --oneline --no-merges -50`
  );
  if (!log) {
    return [];
  }
  return log
    .split('\n')
    .map(l => l.trim())
    .filter(l => /^[a-f0-9]+ (feat|fix|perf)(\(.*?\))?!?:/.test(l))
    .map(l => l.replace(/^[a-f0-9]+\s+/, ''));
}

function bucketCommits(commits) {
  const features = [];
  const fixes = [];
  const performance = [];

  for (const subject of commits) {
    if (/^feat(\(.*?\))?!?:/.test(subject)) {
      features.push(subject.replace(/^feat(\(.*?\))?!?:\s*/, ''));
    } else if (/^fix(\(.*?\))?!?:/.test(subject)) {
      fixes.push(subject.replace(/^fix(\(.*?\))?!?:\s*/, ''));
    } else if (/^perf(\(.*?\))?!?:/.test(subject)) {
      performance.push(subject.replace(/^perf(\(.*?\))?!?:\s*/, ''));
    }
  }

  return { features, fixes, performance };
}

async function callGemini(commits, version) {
  const commitList = commits.length > 0
    ? commits.join('\n')
    : '(no new commits found in this release)';

  const prompt = `You are a technical writer creating release notes for AI.SEE Assist frontend version ${version}.

Here are the raw git commits for this release (format: "type(scope): description"):
${commitList}

Write a concise, professional release summary in plain English for industrial operators and engineers. The summary should:
1. Be 2-4 sentences describing the most important changes
2. Avoid jargon and git commit syntax
3. Focus on what the operator/user will notice or benefit from

Also produce a structured list of changes in these categories:
- features: new capabilities added
- fixes: bugs resolved
- performance: speed or reliability improvements

Respond with ONLY valid JSON in this exact format (no markdown, no explanation):
{
  "summary": "Plain English description of the release...",
  "changes": {
    "features": ["Feature description 1", "Feature description 2"],
    "fixes": ["Fix description 1"],
    "performance": []
  }
}`;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`;

  const payload = {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: { temperature: 0.3 },
  };

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Gemini API error ${response.status}: ${err}`);
  }

  const data = await response.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error('Gemini returned an empty response');
  }

  let clean = text.trim();
  if (clean.startsWith('```json')) {
    clean = clean.slice(7);
  } else if (clean.startsWith('```')) {
    clean = clean.slice(3);
  }
  if (clean.endsWith('```')) {
    clean = clean.slice(0, -3);
  }
  clean = clean.trim();

  return JSON.parse(clean);
}

async function main() {
  console.log('=== generate-release.js (frontend) ===');

  const version =
    process.env.CI_COMMIT_TAG ||
    run('git describe --exact-match --tags HEAD 2>/dev/null') ||
    'dev-mode';
  const commitHash =
    process.env.CI_COMMIT_SHORT_SHA ||
    run('git rev-parse --short HEAD') ||
    'unknown';
  const generatedAt = new Date().toISOString();

  console.log(`Version: ${version}`);
  console.log(`Commit: ${commitHash}`);

  const lastTag = getLastTag();
  const range = lastTag ? `${lastTag}..HEAD` : 'HEAD';
  console.log(`Commit range: ${range}`);

  const commits = collectCommits(range);
  console.log(`Found ${commits.length} feat/fix/perf commit(s)`);

  let summary = '';
  let changes;

  if (!GEMINI_API_KEY) {
    console.log('GEMINI_API_KEY not set — skipping Gemini.');
    changes = bucketCommits(commits);
  } else {
    console.log('Calling Gemini API...');
    try {
      const aiResult = await callGemini(commits, version);
      summary = aiResult.summary || '';
      changes = aiResult.changes || bucketCommits(commits);
      console.log('Gemini response received.');
    } catch (err) {
      console.error(`Gemini call failed: ${err.message}`);
      console.error('Falling back to structured-only changelog (no AI summary).');
      changes = bucketCommits(commits);
      summary = '';
    }
  }

  const versionData = {
    version,
    commitHash,
    buildDate: generatedAt,
    generatedAt,
    changelog: { summary, changes },
  };

  fs.writeFileSync(VERSION_OUT, JSON.stringify(versionData, null, 2) + '\n');
  console.log(`Written: ${VERSION_OUT}`);
  console.log('Done.');
}

main().catch(err => {
  console.error('Fatal:', err.message);
  process.exit(1);
});
