import test from 'node:test';
import assert from 'node:assert/strict';
import { approvePublication } from '../main-publication.mjs';

const repository = 'Victor-AGSP/TallerConnect';
const sha = 'a'.repeat(40);
function fixture() {
  const run = { id: 101, run_number: 8, run_attempt: 1, workflow_id: 99, head_sha: sha, head_branch: 'main', event: 'push', status: 'completed', conclusion: 'success', repository: { full_name: repository }, head_repository: { full_name: repository } };
  const state = { main: sha, run, listed: [run], reads: 0, advanced: false, workflow: { id: 99, path: '.github/workflows/ci.yml', state: 'active' } };
  const args = {
    eventName: 'workflow_run', repository, ref: 'refs/heads/main', selectedSha: sha,
    event: { repository: { full_name: repository }, workflow_run: structuredClone(run) },
    get: async (route) => {
      if (route.endsWith('/git/ref/heads/main')) return { object: { sha: state.advanced && state.reads++ ? 'b'.repeat(40) : state.main } };
      if (route.endsWith('/actions/workflows/ci.yml')) return state.workflow;
      if (route.includes('/runs?')) return { workflow_runs: state.listed };
      if (route.endsWith('/actions/runs/101')) return state.run;
      throw new Error('Petición inesperada en prueba: ' + route);
    },
  };
  return { args, state };
}
test('autoriza exactamente el SHA vigente y CI push de main', async () => {
  const { args } = fixture(); assert.deepEqual(await approvePublication(args), { sha, ciRunId: 101, ciAttempt: 1 });
});
for (const [name, mutate] of [
  ['PR exitoso', (a) => { a.event.workflow_run.event = 'pull_request'; }],
  ['fork', (a) => { a.event.workflow_run.head_repository.full_name = 'fork/TallerConnect'; }],
  ['otra rama', (a) => { a.event.workflow_run.head_branch = 'deploy/kubero-frontend'; }],
  ['CI fallido', (a) => { a.event.workflow_run.conclusion = 'failure'; }],
  ['otro SHA', (a) => { a.event.workflow_run.head_sha = 'b'.repeat(40); }],
  ['SHA abreviado', (a) => { a.selectedSha = 'a'.repeat(7); }],
  ['inyección en SHA', (a) => { a.selectedSha = '$(printf synthetic)'; }],
  ['repositorio ajeno', (a) => { a.repository = 'fork/TallerConnect'; }],
]) test(`rechaza evento ${name} antes de leer API`, async () => {
  const { args } = fixture(); mutate(args); args.get = () => { throw new Error('API no debe consultarse'); };
  await assert.rejects(approvePublication(args), (error) => !error.message.includes('API no debe'));
});
for (const [name, mutate] of [
  ['main avanzó antes del build', (s) => { s.main = 'b'.repeat(40); }],
  ['main avanzó antes de latest', (s) => { s.advanced = true; }],
  ['CI pendiente', (s) => { s.run.status = 'in_progress'; s.run.conclusion = null; }],
  ['reintento posterior fallido', (s) => { s.run.run_attempt = 2; s.run.conclusion = 'failure'; }],
  ['evento de intento anterior', (s) => { s.run.run_attempt = 2; }],
  ['CI de PR en API', (s) => { s.run.event = 'pull_request'; }],
  ['fork en API', (s) => { s.run.head_repository.full_name = 'fork/TallerConnect'; }],
  ['otro workflow', (s) => { s.run.workflow_id = 100; }],
  ['sin CI para el SHA', (s) => { s.listed = []; }],
  ['workflow deshabilitado', (s) => { s.workflow.state = 'disabled_manually'; }],
]) test(`rechaza ${name}`, async () => { const { args, state } = fixture(); mutate(state); await assert.rejects(approvePublication(args)); });
test('manual requiere main y CI del SHA; no acepta rama alternativa', async () => {
  const { args, state } = fixture(); args.eventName = 'workflow_dispatch';
  assert.equal((await approvePublication(args)).sha, sha);
  args.ref = 'refs/heads/deploy/kubero-frontend'; await assert.rejects(approvePublication(args));
  args.ref = 'refs/heads/main'; state.run.conclusion = 'failure'; await assert.rejects(approvePublication(args));
});
test('no usa una ejecución success anterior si la más nueva falla', async () => {
  const { args, state } = fixture(); args.eventName = 'workflow_dispatch';
  state.listed = [{ ...state.run, id: 90, run_number: 7 }, state.run]; state.run.conclusion = 'failure';
  await assert.rejects(approvePublication(args));
});
