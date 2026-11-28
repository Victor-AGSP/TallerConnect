#!/usr/bin/env node
/** Autoriza exclusivamente el HEAD vigente de main con CI push satisfactorio. */
import { readFileSync, appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const SHA = /^[0-9a-f]{40}$/;
const sameRepo = (value, expected) => typeof value === 'string' && value.toLowerCase() === expected.toLowerCase();

export function assertCiRun(run, { repository, workflowId, sha }) {
  if (run.workflow_id !== workflowId || run.head_sha !== sha || run.head_branch !== 'main' || run.event !== 'push' ||
      run.status !== 'completed' || run.conclusion !== 'success' || !sameRepo(run.repository?.full_name, repository) || !sameRepo(run.head_repository?.full_name, repository)) {
    throw new Error('CI no acredita un push satisfactorio del SHA seleccionado a main del propio repositorio.');
  }
}

export async function approvePublication({ eventName, event, repository, ref, selectedSha, get }) {
  if (!sameRepo(repository, 'Victor-AGSP/TallerConnect') || !SHA.test(selectedSha ?? '')) throw new Error('Repositorio o SHA completo no válido.');
  if (!sameRepo(event.repository?.full_name, repository)) throw new Error('El evento no pertenece al repositorio oficial.');
  if (eventName === 'workflow_run') {
    const run = event.workflow_run;
    if (run?.event !== 'push' || run.head_branch !== 'main' || run.head_sha !== selectedSha || run.conclusion !== 'success' || !sameRepo(run.head_repository?.full_name, repository)) {
      throw new Error('workflow_run rechazado: origen distinto de push a main del repositorio oficial.');
    }
  } else if (eventName !== 'workflow_dispatch' || ref !== 'refs/heads/main') {
    throw new Error('La publicación manual solo se permite desde main.');
  }
  const prefix = `/repos/${repository}`;
  const main = await get(`${prefix}/git/ref/heads/main`);
  if (main.object?.sha !== selectedSha) throw new Error('SHA obsoleto: ya no es el HEAD oficial de main.');
  const workflow = await get(`${prefix}/actions/workflows/ci.yml`);
  if (workflow.path !== '.github/workflows/ci.yml' || workflow.state !== 'active') throw new Error('No se encontró el workflow CI oficial activo.');
  // No filtrar por success: un intento posterior fallido no puede ocultarse.
  const listed = await get(`${prefix}/actions/workflows/${workflow.id}/runs?branch=main&event=push&head_sha=${selectedSha}&per_page=100`);
  const candidates = (listed.workflow_runs ?? []).filter((run) => run.head_sha === selectedSha && run.event === 'push' && run.head_branch === 'main');
  candidates.sort((a, b) => b.run_number - a.run_number || b.id - a.id);
  const latest = candidates[0];
  if (!latest) throw new Error('No hay ejecución CI push para ese SHA en main.');
  const run = await get(`${prefix}/actions/runs/${latest.id}`);
  assertCiRun(run, { repository, workflowId: workflow.id, sha: selectedSha });
  if (eventName === 'workflow_run' && (run.id !== event.workflow_run.id || run.run_attempt !== event.workflow_run.run_attempt)) {
    throw new Error('Evento CI antiguo: existe una ejecución o intento posterior.');
  }
  const current = await get(`${prefix}/git/ref/heads/main`);
  if (current.object?.sha !== selectedSha) throw new Error('main avanzó durante la autorización.');
  return { sha: selectedSha, ciRunId: run.id, ciAttempt: run.run_attempt };
}

export async function main(env = process.env) {
  const event = JSON.parse(readFileSync(env.GITHUB_EVENT_PATH, 'utf8'));
  const result = await approvePublication({
    eventName: env.GITHUB_EVENT_NAME, event, repository: env.GITHUB_REPOSITORY, ref: env.GITHUB_REF, selectedSha: env.TARGET_SHA,
    get: async (route) => {
      const response = await fetch(`https://api.github.com${route}`, {
        headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${env.GH_TOKEN}`, 'X-GitHub-Api-Version': '2022-11-28' },
        signal: AbortSignal.timeout(20000), redirect: 'error',
      });
      if (!response.ok) throw new Error(`GitHub no autorizó la comprobación (${response.status}).`);
      return response.json();
    },
  });
  if (env.GITHUB_OUTPUT) appendFileSync(env.GITHUB_OUTPUT, `sha=${result.sha}\nci_run_id=${result.ciRunId}\n`);
  console.log(`main aprobado: ${result.sha}; CI ${result.ciRunId}, intento ${result.ciAttempt}.`);
  return result;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => { console.error(error.message); process.exitCode = 1; });
}
