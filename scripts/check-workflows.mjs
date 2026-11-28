#!/usr/bin/env node
/** YAML real y contratos de seguridad; no ejecuta GitHub Actions ni usa red. */
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { load } = require('js-yaml'); // Dependencia ya fijada en package-lock (ESLint/Expo).
const workflows = {};
for (const name of readdirSync('.github/workflows').filter((file) => /\.ya?ml$/.test(file))) {
  const workflow = load(readFileSync(`.github/workflows/${name}`, 'utf8'));
  assert.equal(typeof workflow.name, 'string'); assert.ok(workflow.on && workflow.jobs);
  workflows[name] = workflow;
}
const workflow = workflows['kubero-frontend.yml'];
assert.deepEqual(Object.keys(workflow.on).sort(), ['workflow_dispatch', 'workflow_run']);
assert.deepEqual(workflow.on.workflow_run, { workflows: ['CI'], types: ['completed'], branches: ['main'] });
assert.equal(workflow.on.workflow_dispatch.inputs.sha.required, true);
assert.equal(workflow.concurrency.group, 'tallerconnect-frontend-main-publication');
assert.equal(workflow.concurrency['cancel-in-progress'], false);
assert.deepEqual(workflow.permissions, { contents: 'read', actions: 'read' });
const job = workflow.jobs['build-and-push'];
assert.deepEqual(job.permissions, { contents: 'read', actions: 'read', packages: 'write' });
function allowed(eventName, event, ref = 'refs/heads/main') {
  return vm.runInNewContext(job.if, { github: { event_name: eventName, event, ref, repository: 'Victor-AGSP/TallerConnect' } }, { timeout: 500 });
}
const run = { conclusion: 'success', event: 'push', head_branch: 'main', head_repository: { full_name: 'Victor-AGSP/TallerConnect' } };
assert.equal(allowed('workflow_run', { workflow_run: run }), true);
for (const changed of [{ conclusion: 'failure' }, { event: 'pull_request' }, { head_branch: 'Leo' }, { head_repository: { full_name: 'fork/TallerConnect' } }]) assert.equal(allowed('workflow_run', { workflow_run: { ...run, ...changed } }), false);
assert.equal(allowed('workflow_dispatch', {}), true);
assert.equal(allowed('workflow_dispatch', {}, 'refs/heads/deploy/kubero-frontend'), false);
const steps = job.steps;
const checkout = steps.filter((step) => step.uses?.startsWith('actions/checkout@'));
assert.deepEqual(checkout.map((step) => step.with.ref), ['main', '${{ steps.approved.outputs.sha }}']);
assert.ok(checkout.every((step) => step.with['persist-credentials'] === false));
const build = steps.find((step) => step.uses === 'docker/build-push-action@v6');
assert.equal(build.with.tags, '${{ env.IMAGE }}:${{ steps.approved.outputs.sha }}');
assert.match(build.with.labels, /org\.opencontainers\.image\.revision=\$\{\{ steps\.approved\.outputs\.sha \}\}/);
assert.equal(job.env.TARGET_SHA, '${{ github.event.workflow_run.head_sha || inputs.sha }}');
assert.equal(job.env.IMAGE, 'ghcr.io/victor-agsp/tallerconnect-frontend');
const promote = steps.at(-1).run;
assert.ok(promote.indexOf('node scripts/main-publication.mjs') < promote.indexOf('docker buildx imagetools create'));
assert.match(promote, /"\$IMAGE@\$IMAGE_DIGEST"/);
const dockerfile = readFileSync('Dockerfile', 'utf8');
const args = { EXPO_PUBLIC_APP_ENV: 'integration', EXPO_PUBLIC_API_URL: 'https://frontend-movil.inf.uct.cl/api', EXPO_PUBLIC_USE_MOCK_AUTH: 'false', EXPO_PUBLIC_USE_MOCK_SERVICES: 'false', EXPO_PUBLIC_DEMO_WORKFLOW: 'false' };
for (const [key, value] of Object.entries(args)) {
  assert.ok(build.with['build-args'].split('\n').includes(`${key}=${value}`));
  assert.ok(dockerfile.includes(`ARG ${key}=${value}`));
  assert.ok(dockerfile.includes(`ENV ${key}=\u0024{${key}}`));
}
assert.ok(workflows['ci.yml'].on.push.branches.includes('main'));
const ciExport = workflows['ci.yml'].jobs.verify.steps.find((step) => step.run === 'npm run export:android');
assert.deepEqual(ciExport.env, args);
console.log(`PASS: ${Object.keys(workflows).length} YAML válidos; eventos, permisos, exclusión de forks/PR, SHA, concurrencia, promoción por digest y cinco variables comprobados.`);
