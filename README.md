<div align="center">

**🇧🇷 Português** · [🇺🇸 English](README.en.md)

![mirrorsmith](assets/cover.png)

# mirrorsmith

**Espelha ou recria sites ao vivo a partir da URL — com fidelidade medida e relatório honesto de gaps.**

Clona um site como **cópia offline-runnable** _ou_ o reconstrói em **código limpo e editável**, serve local, e valida o resultado com um **score perceptual de fidelidade** + a lista honesta do que _não_ deu pra reproduzir. A resposta aberta, local e mensurável aos produtos pagos de "site cloning".

[![License: MIT](https://img.shields.io/badge/license-MIT-amber.svg)](./LICENSE)
[![Claude Code](https://img.shields.io/badge/Claude%20Code-skill-orange.svg)](https://docs.claude.com/en/docs/claude-code/skills)
[![Chrome DevTools MCP](https://img.shields.io/badge/requires-Chrome%20DevTools%20MCP-teal.svg)](https://github.com/anthropics/claude-code/blob/main/docs/mcp.md)
[![Node](https://img.shields.io/badge/node-%E2%89%A524-339933.svg)](https://nodejs.org)
[![Tests](https://img.shields.io/badge/tests-30%2F30-brightgreen.svg)](#-arquitetura)
[![PT-BR](https://img.shields.io/badge/docs-PT--BR-green.svg)](#)

</div>

---

## ⚡ O que faz

Você precisa de um site na mão — pra migrar sem ter o código-fonte, refazer uma landing, clonar uma referência pra editar, ou fazer um rebrand. Manda:

```
mirror this site: https://mattis.framer.website
```

E recebe, em minutos, uma **cópia local que roda** — com um número dizendo o quão fiel ela é:

> _"Descobri o stack (Framer), mapeei 86 requests, separei os assets do site do lixo de editor/analytics. Baixei HTML + CSS + chunks JS + fontes + imagens + vídeo, reescrevi as URLs pra local, servi em `localhost:4321`. Medi a fidelidade no viewport-alvo: **96,71%**. Gaps reportados: relógio ao vivo do hero (não-determinístico), badges do editor Framer (excluídos de propósito). Contrato de serving em `serving-contract.json`."_

Não é "baixa e reza". É **captura → reescrita → serve → validação medida → relatório honesto**. Nunca finge 100% quando tem gap.

## 🎭 Dois modos

O mesmo pipeline, dois resultados — a skill escolhe (e confirma com você):

| | **Mirror** 🪞 | **Recreate** ✏️ |
|---|---|---|
| **O que entrega** | A experiência _deployada_, rodando offline | Código-fonte limpo que **você possui** |
| **Melhor pra** | Preservar exato, animações/WebGL intactos | Migração, rebuild, rebrand, manutenção |
| **Editável?** | Pouco (patch de conteúdo/cor) | Totalmente (componentizado) |
| **Fidelidade** | Máxima (preserva o runtime) | Alta, mas secundária à editabilidade |

> Na dúvida, ele sugere **Mirror** (menor risco de perder comportamento) e oferece Recreate como follow-up.

## 🎯 Por que vale a pena

Clonar site costuma cair em dois extremos:

❌ **"Salva a página e copia o CSS"** — quebra em site moderno, some com as animações, e você descobre no navegador que metade não carrega  
❌ **Produto fechado que "clona"** — te dá uma cópia e afirma que ficou ótima, sem te mostrar _onde_ mentiu

**Aqui é diferente** — o diferencial é **honestidade medida**:

- 📊 **Fidelidade é um número, não uma alegação** — screenshot da versão viva vs. local, diff perceptual (`pixelmatch`) → **% no viewport-alvo** + imagens de diff
- 🔌 **Prova de offline** — recarrega com a rede bloqueada; se o mirror depender secretamente do site vivo, isso é **falha reportada**, com as URLs culpadas
- 🧾 **Relatório de gaps brutalmente honesto** — o que não deu pra reproduzir (dado ao vivo, asset bloqueado, DRM, chunk não localizado) aparece com o motivo — **nunca um 100% falso**
- 🧠 **Sabe quando não dá** — recusa burlar login/paywall/DRM e reporta como gap em vez de contornar
- 🆓 **Aberto, local, transparente** — roda na sua máquina, sem custo, o código todo à vista
- 🔁 **Confiabilidade que se mede** — um harness de eval que roda a skill contra um set de sites e **pega regressão** entre versões

## 🛠 Como funciona (o pipeline)

```
URL ──► 1 Intake ──► 2 Discovery ──► 3 Mode ──► 4 Build ──► 5 Serve ──► 6 Validate ──► 7 Report
         consent      fingerprint     mirror/     capture+     local        diff % +        fidelidade +
         viewport     rotas/assets    recreate    rewrite      +contract     offline proof   gaps honestos
```

| # | Fase | O que faz | Ferramenta |
|---|------|-----------|------------|
| 1 | **Intake** | URL + flags; **gate de ética** (você tem direito de clonar?); escolhe viewports | — |
| 2 | **Discovery** | Fingerprint do stack, enumera rotas/assets/animações/gates, separa deps externas | Chrome DevTools MCP |
| 3 | **Mode** | Rubrica Mirror vs Recreate; sugere e confirma | — |
| 4 | **Build** | Baixa assets, reescreve URLs (incl. imports dentro dos `.mjs`) ou gera código limpo | `capture` · `rewrite-urls` · `rewrite-js-imports` |
| 5 | **Serve** | Sobe server local (SPA + byte-range) e declara o contrato de serving | `serve` |
| 6 | **Validate** | Diff perceptual por viewport/scroll + prova de offline + experience-gates | `screenshot-diff` · `offline-check` |
| 7 | **Report** | Fidelidade %, contrato de serving, mapa de editabilidade, e **"Não reproduzido"** | — |

## 📊 Prova real — Mattis a 96,7%

A skill nasceu de um caso concreto: espelhar o template Framer [**mattis.framer.website**](https://mattis.framer.website/) — um portfólio com hero cinematográfico, marquees, parallax e ~31 chunks JS.

**O que o pipeline entregou, rodando de verdade:**

| Etapa | Resultado |
|-------|-----------|
| Captura ao vivo | 9/9 assets baixados (HTML + CSS + fontes + imagens + vídeo), 200 em todos |
| Reescrita | URLs → local, incl. matching query-insensitive + `srcset` (Framer usa variantes) |
| Serve | `localhost:4321` renderizou o hero **fielmente** (card, wordmark, assinatura laranja, nav) |
| **Fidelidade medida** | **96,71%** vs. o hero original (`screenshot-diff`) |
| Gaps reportados | relógio ao vivo · badges do editor Framer · JS pesado ainda da CDN (fronteira de hardening) |

Os 3,3% de diferença? O relógio ao vivo do hero e timing de hidratação — reportados, não escondidos. **É esse o ponto: medir honestamente.**

## 🧱 Arquitetura

Híbrido (Tier 3): uma **espinha** orquestra; quatro sub-skills isolam a complexidade real. O trabalho de navegador é feito pelo agente via Chrome DevTools MCP _dentro_ das SKILLs; os scripts são **puros e testados** (`npm test` → 30/30).

```
mirrorsmith/                    espinha SKILL.md + references/ + scripts/ + assets/eval-set/
mirrorsmith-runtime-mirror/     captura → reescrita → mirror offline-runnable
mirrorsmith-recreate/           rebuild limpo e editável (+ rebrand)
mirrorsmith-validate/           diff perceptual + prova de offline + relatório
mirrorsmith-eval/               regressão da skill contra um set de sites
```

| Script | Papel |
|--------|-------|
| `serve.mjs` | Server estático local (fallback SPA, byte-range pra mídia) |
| `capture.mjs` | Baixa uma lista de assets → arquivos locais + `manifest.json` |
| `rewrite-urls.mjs` | Aponta assets pra cópias locais (query-insensitive + `srcset`), tira SRI/SW |
| `rewrite-js-imports.mjs` | Reescreve imports absolutos dentro dos `.mjs`/`.js` → local (SPA offline) |
| `screenshot-diff.mjs` | Diff perceptual → fidelidade % (com penalidade honesta de tamanho) |
| `offline-check.mjs` | Varre o mirror por dependência de origin vivo |
| `benchmark.mjs` | Agrega runs de eval + detecta regressão entre versões |

> Spec e plano de implementação vivem em `docs/superpowers/` (feito no fluxo spec → plano → TDD).

## 🚀 Como instalar

### Opção 1 — Pessoal

```bash
git clone https://github.com/eduardodotai/mirrorsmith.git
cd mirrorsmith
npm install                                 # deps pra rodar os testes
bash mirrorsmith/scripts/install.sh         # copia as 5 skills → ~/.claude/skills + instala deps de runtime
```

Reinicia o Claude Code. Pronto — manda `mirror this site: <url>`.

### Opção 2 — Time / projeto compartilhado

```bash
cd seu-projeto
git submodule add https://github.com/eduardodotai/mirrorsmith.git .claude/skills-src/mirrorsmith
bash .claude/skills-src/mirrorsmith/mirrorsmith/scripts/install.sh
```

### Opção 3 — Local de teste (sem tocar no seu dir real)

```bash
CLAUDE_SKILLS_DIR=/tmp/skills bash mirrorsmith/scripts/install.sh
```

## 📋 Requisitos

- [Claude Code](https://claude.ai/code) CLI ou extensão IDE
- [Chrome DevTools MCP](https://github.com/anthropics/claude-code/blob/main/docs/mcp.md) habilitado — **obrigatório** (captura, screenshots e a prova de offline)
- **Node ≥ 24** e **npm** (scripts em ESM; testes via `node --test`)

## 🎮 Como usar

Dentro do Claude Code, depois de instalado:

```bash
# Mirror (padrão) — cópia offline-runnable + relatório de fidelidade
mirror this site: https://example.com

# Recreate — código-fonte limpo e editável
recreate https://example.com in clean code

# Rebrand — recreate + troca de cor/logo/fonte/cópia/mídia
rebrand https://example.com
```

Flags que a skill entende: `--recreate`, `--rebrand <manifesto>`, `--viewport <lxa>` (repetível), `--routes <n|lista>`, `--mode mirror|recreate`.

**Bônus:** a skill auto-dispara em termos como _"clone this site"_, _"mirror this URL"_, _"make a local copy"_, _"recreate this page"_, _"rebrand this site"_, ou quando o fonte original sumiu/tá bagunçado.

## 🔬 Como a fidelidade é medida

1. **Screenshots** da versão viva vs. local em cada viewport (default `1440×900` + `390×844`) e em várias posições de scroll (e por rota).
2. **Diff perceptual** com `pixelmatch` → `scorePct = 100·(1 − mismatch)` + imagens de diff.
3. **Prova de offline** em duas camadas: scan estático por refs de origin vivo **+** reload com a rede bloqueada (CDP). Qualquer request pro origin vivo = **falha**, com as URLs.
4. **Regra de honestidade (dura):** o relatório **nunca** escreve 100%/completo se existe qualquer gap. Cada coisa não reproduzida vem com o motivo.

## 🧪 O que preserva vs. reporta como gap

**Captura & torna offline:** HTML (SSR ou DOM renderizado), CSS, chunks JS/`.mjs` (com imports reescritos), fontes (todos os subsets), imagens (incl. variantes `srcset`), vídeo/áudio (com byte-range), WASM.

**Exclui de propósito** (lista como `externalDeps`, nunca baixa): analytics (GA, `events.framer.com`), overlays de editor (`framer.com/edit`), chat widgets, cookie-consent, A/B testing.

**Reporta como gap honesto** (não finge): dado ao vivo via `fetch()` em runtime, mídia streamed/DRM, assets bloqueados, URLs assinadas/expiráveis, frames não-determinísticos de WebGL/canvas.

## ⚖️ Ética & licença

Use só em sites que você tem direito de clonar — seus, de cliente, demo, migração ou trabalho permitido. A skill **recusa** burlar auth/paywall/DRM e respeita `robots`/ToS; conteúdo bloqueado vira gap, não é contornado. Respeite copyrights, licenças e trademarks.

Código sob [MIT](./LICENSE).

## 🗺 Status & roadmap

- ✅ Núcleo executável — **7 scripts, 30/30 testes**
- ✅ **Mirror provado** no Mattis ao vivo — **96,7%** de fidelidade no hero
- ✅ Espinha + 4 sub-skills (runtime-mirror, recreate, validate, eval) + 8 módulos de referência
- ✅ **Modo Recreate** (rebuild editável + rebrand)
- ✅ **Harness de eval** — `benchmark.mjs` pega regressão (below-min / fidelity-drop / offline-broke)
- ✅ **Hardening offline-SPA** — reescrita de imports dentro dos `.mjs`
- 🔭 Próximo: popular o eval-set com sites permitidos · rodar um rebuild completo real no modo recreate · `fetch()` de dado vivo segue reportado como gap · port pro Codex (via `skill-forge-convert`)

## 🔗 Skills relacionadas

- 🎨 [**site-identity-snapshot**](https://github.com/eduardodotai/site-identity-snapshot) — captura a identidade visual completa de um site (tokens, guia, assets). O mirrorsmith reaproveita essa técnica no modo Recreate.
- 🧩 [**patterns-audit**](https://github.com/eduardodotai/patterns-audit) — audit multi-agent de SOLID/DRY/GoF/code smells, score 0-100

---

<div align="center">

_Construído com disciplina: spec → plano → TDD → prova viva → eval._ · **Measure honestly. Ship confidently.**

</div>
