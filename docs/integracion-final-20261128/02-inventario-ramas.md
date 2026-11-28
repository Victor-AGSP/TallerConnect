# 02 — Inventario de ramas, ancestros y decisiones

Hashes completos: [evidencias/refs-inicial.txt](evidencias/refs-inicial.txt) (tomado
después de `git fetch --all --prune`) y [evidencias/final/git-refs-final.json](evidencias/final/git-refs-final.json).
Verificación con `git merge-base`, `git merge-base --is-ancestor` y `git rev-list --left-right --count`.

## Verificación A (checkpoint)

- Rama `Victor`, HEAD `ec3ad0b`, 41 commits por delante de origin/Victor, árbol limpio.
- Worktrees previos: `chore/expo-58.1` (scratchpad de otra sesión) y
  `estabilizacion/expo-58.1-fase-3-7` (`/tmp/tallerconnect-expo-fase-3-7`). No se tocaron.
- Stash: 4 entradas, inspeccionadas sin aplicar; idénticas al final ([stash-inicial.txt](evidencias/stash-inicial.txt)).
- `git fsck`: código 0; solo objetos *dangling*.
- Backend: 1027 SHA-256 correctos, mismo conjunto de archivos, sin permisos de escritura.
- **Novedad del fetch:** `origin/Leo` avanzó `128abcb → b35ffa6` (commit de Leonardo de 11:27,
  posterior al mapa de integración). El mapa reportaba 38 commits exclusivos; ahora son 39.
- Nombres nuevos sin colisión: `checkpoint/pre-integracion-final-20261128` e
  `integracion/final-tallerconnect-20261128` (no existían; sin sufijo).

## Clasificación

Victor/V = `ec3ad0b`. «V/R» = commits exclusivos de Victor / de la rama.

| Rama | HEAD | Ancestro común con V | V/R | Contenida en | Decisión |
|---|---|---|---|---|---|
| origin/Develop | `128abcb` | `bc00917` | 81/38 | origin/Leo | **Merge** `30f15bd` |
| origin/Juan | `128abcb` | `bc00917` | 81/38 | = origin/Develop (mismo hash) | Indirecta vía Develop |
| origin/Javier | `834ed7b` | `bc00917` | 81/18 | origin/Develop (`007d1a4`) | Indirecta vía Develop |
| origin/Leo | `b35ffa6` | `bc00917` | 81/39 | — (superconjunto de Develop) | **Merge** `7dd6117` (1 commit nuevo) |
| Develop (local) | `be66199` | `bc00917` | 81/16 | origin/Develop | Indirecta (atrasada 22) |
| origin/main, main | `6bf6fd1` | `bc00917` | 81/8 | origin/Develop | Indirecta |
| origin/integracion/unificacion-20261107-155448 | `45d2e90` | `bc00917` | 81/4 | origin/main | Indirecta |
| origin/seguridad/dependencias-expo-20261107 | `7d9643f` | `bc00917` | 81/5 | origin/main | Indirecta |
| origin/deploy/kubero-frontend | `73948df` | `24bfbbe` | 56/4 | — | **Merge** `049e47d` (solo 5 archivos de despliegue; su merge `2ca93d3` de origin/Victor ya estaba contenido) |
| estabilizacion/expo-58.1-fase-3-7 | `f9d282f` | `d0aee7c` | 1/1 | — | **Merge** `87f64f8` |
| chore/expo-58.1 | `7c002ae` | `08c2316` | 24/2 | — | **No se integra**: sustituida por la candidata (todas sus versiones ≤ integración; plugin `expo-image` presente) |
| origin/Victor | `5de503b` | `5de503b` | 41/0 | Victor | Ya contenida |
| checkpoint/estable-2026-11-24 | `17fc162` | `17fc162` | 42/0 | Victor | Ya contenida |

Notas:

- Mismo número de commits no implica igualdad: origin/Juan y origin/Develop son idénticas
  **por hash** (`128abcb`); origin/Leo tiene uno más.
- La candidata Expo **no** contiene el último HEAD de Victor (`ec3ad0b`, solo documentación):
  su ancestro común es `d0aee7c`.
- No se hicieron merges redundantes: Juan, Javier, main, Develop local y las ramas de
  noviembre llegan como ancestros de origin/Develop.

## Comprobación final

Todas las ramas anteriores son ancestros de la integración, salvo `chore/expo-58.1`.
Ninguna rama original cambió de hash; la única ref modificada es la rama de integración
([git-refs-final.json](evidencias/final/git-refs-final.json)). Ningún archivo de Victor,
Develop, Leo ni Kubero quedó eliminado en la integración (`git diff --diff-filter=D` vacío).
