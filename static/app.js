/* Central de Ocorrências — front-end (JavaScript puro, sem bibliotecas externas). */
"use strict";

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const estado = { eu: null, aba: "visao", opcoes: null, timers: [], filaIds: null, auditoria: null };

/* ------------------------------------------------------------------ utilidades */
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const num = (n, d = 0) => Number(n || 0).toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d });
const dataHora = (iso) => iso ? new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";
const diaCurto = (iso) => new Date(iso + "T12:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
const slug = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-");
const iniciais = (n) => String(n || "?").trim().split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
const PAPEL = { adm: "Administrador", membro: "Membro", visualizador: "Visualizador" };
const STATUS_CMD = { pendente: "Na fila", executando: "Executando", concluido: "Concluído", erro: "Erro", cancelado: "Cancelado" };

function haQuanto(iso) {
  if (!iso) return "";
  const s = Math.round((Date.now() - new Date(iso)) / 1000);
  if (s < 45) return "agora";
  if (s < 3600) return `há ${Math.round(s / 60)} min`;
  if (s < 86400) return `há ${Math.round(s / 3600)} h`;
  return dataHora(iso);
}

async function api(metodo, url, corpo) {
  const r = await fetch(url, {
    method: metodo, credentials: "same-origin",
    headers: { "X-Central": "1", ...(corpo ? { "Content-Type": "application/json" } : {}) },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  let dados = {};
  try { dados = await r.json(); } catch { /* resposta sem corpo */ }
  if (r.status === 401 && url !== "/api/login") { mostrarLogin(dados.erro); throw new Error(dados.erro || "Sessão expirada"); }
  if (!r.ok) throw new Error(dados.erro || `Erro ${r.status}`);
  return dados;
}

function aviso(texto, tipo = "ok") {
  const el = document.createElement("div");
  el.className = `aviso ${tipo}`;
  el.textContent = texto;
  $("#avisos").append(el);
  setTimeout(() => { el.classList.add("sai"); setTimeout(() => el.remove(), 400); }, 4200);
}

/* contador animado */
function animarNumero(el, valor, { casas = 0, sufixo = "" } = {}) {
  if (!el) return;
  const fim = Number(valor) || 0;
  const reduzir = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const inicio = performance.now(), dur = reduzir ? 1 : 1400;
  const passo = (t) => {
    const p = Math.min(1, (t - inicio) / dur), e = 1 - Math.pow(1 - p, 4);
    el.innerHTML = `${num(fim * e, casas)}${sufixo ? `<small>${esc(sufixo)}</small>` : ""}`;
    if (p < 1) requestAnimationFrame(passo);
  };
  requestAnimationFrame(passo);
}

/* ------------------------------------------------------------------ efeitos */
document.addEventListener("pointermove", (ev) => {
  const c = ev.target.closest?.(".brilho");
  if (!c) return;
  const r = c.getBoundingClientRect();
  c.style.setProperty("--mx", `${ev.clientX - r.left}px`);
  c.style.setProperty("--my", `${ev.clientY - r.top}px`);
}, { passive: true });

const observador = new IntersectionObserver((itens) => itens.forEach((i) => {
  if (i.isIntersecting) { i.target.classList.add("visivel"); observador.unobserve(i.target); }
}), { threshold: 0.12 });
const revelar = (raiz = document) => $$(".revelar:not(.visivel)", raiz).forEach((el, i) => {
  el.style.transitionDelay = `${Math.min(i, 8) * 70}ms`;
  observador.observe(el);
});

/* ------------------------------------------------------------------ login / sessão */
function mostrarLogin(msg) {
  estado.timers.forEach(clearInterval); estado.timers = [];
  estado.eu = null;
  $("#app").hidden = true; $("#tela-login").hidden = false;
  $("#login-erro").textContent = estado.jaEntrou ? (msg || "") : "";  // na 1ª abertura não mostra "sessão expirada"
  revelar($("#tela-login"));
  setTimeout(() => $("#form-login [name=usuario]").focus(), 50);
}

$("#form-login").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const f = ev.target, botao = $("button", f);
  $("#login-erro").textContent = "";
  if (!f.usuario.value.trim() || !f.senha.value) { $("#login-erro").textContent = "Informe usuário e senha."; return; }
  botao.disabled = true;
  try {
    estado.eu = await api("POST", "/api/login", { usuario: f.usuario.value.trim(), senha: f.senha.value });
    f.senha.value = "";
    entrarNoApp();
  } catch (e) { $("#login-erro").textContent = e.message; }
  finally { botao.disabled = false; }
});

function entrarNoApp() {
  const eu = estado.eu;
  estado.jaEntrou = true;
  $("#tela-login").hidden = true; $("#app").hidden = false;
  $("#usuario-nome").textContent = eu.nome;
  $("#usuario-papel").textContent = PAPEL[eu.papel];
  $("#avatar").textContent = iniciais(eu.nome);
  $$("[data-so]").forEach((el) => { el.hidden = !el.dataset.so.split(",").includes(eu.papel); });
  const h = new Date().getHours();
  $("#saudacao").textContent = `${h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite"}, ${eu.nome.split(" ")[0]}`;
  const inicial = location.hash.slice(1);
  trocarAba(["visao", "comando", "auditoria"].includes(inicial) && !$(`[data-aba="${inicial}"]`).hidden ? inicial : "visao");
  atualizarRpa();
  estado.timers.push(setInterval(atualizarRpa, 15000));
  estado.timers.push(setInterval(() => { if (estado.aba === "comando" && !document.hidden) carregarFila(true); }, 5000));
  estado.timers.push(setInterval(() => { if (estado.aba === "visao" && !document.hidden) carregarVisao(true); }, 60000));
}

/* menu do usuário */
$("#usuario-botao").addEventListener("click", () => {
  const m = $("#menu-usuario"), abrir = m.hidden;
  m.hidden = !abrir; $("#usuario-botao").setAttribute("aria-expanded", String(abrir));
});
document.addEventListener("click", (ev) => {
  if (!ev.target.closest(".usuario")) { $("#menu-usuario").hidden = true; $("#usuario-botao").setAttribute("aria-expanded", "false"); }
});
$("#menu-usuario").addEventListener("click", async (ev) => {
  const acao = ev.target.dataset.acao;
  $("#menu-usuario").hidden = true;
  if (acao === "sair") { await api("POST", "/api/logout").catch(() => {}); mostrarLogin(); }
  if (acao === "senha") {
    dialogo({
      titulo: "Alterar senha", botao: "Alterar",
      corpo: `<label class="campo"><span>Senha atual</span><input type="password" name="atual" autocomplete="current-password" required></label>
              <label class="campo"><span>Nova senha</span><input type="password" name="nova" autocomplete="new-password" required></label>
              <label class="campo"><span>Repita a nova senha</span><input type="password" name="repete" autocomplete="new-password" required></label>`,
      salvar: async (f) => {
        if (f.nova.value !== f.repete.value) throw new Error("As senhas não conferem.");
        await api("POST", "/api/eu/senha", { atual: f.atual.value, nova: f.nova.value });
        aviso("Senha alterada.");
      },
    });
  }
});

/* ------------------------------------------------------------------ abas */
function moverIndicador() {
  const ativo = $(".abas [aria-selected=true]"), ind = $(".abas-indicador");
  if (!ativo || !ind) return;
  ind.style.width = `${ativo.offsetWidth}px`;
  ind.style.transform = `translateX(${ativo.offsetLeft}px)`;
}
window.addEventListener("resize", moverIndicador);

function trocarAba(aba) {
  estado.aba = aba;
  history.replaceState(null, "", `#${aba}`);
  $$(".abas [role=tab]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.aba === aba)));
  $$(".aba-conteudo").forEach((s) => { s.hidden = s.id !== `aba-${aba}`; });
  moverIndicador();
  window.scrollTo({ top: 0, behavior: "smooth" });
  if (aba === "visao") carregarVisao();
  if (aba === "comando") carregarComando();
  if (aba === "auditoria") carregarAuditoria();
}
$(".abas").addEventListener("click", (ev) => { const b = ev.target.closest("[data-aba]"); if (b) trocarAba(b.dataset.aba); });
$(".abas").addEventListener("keydown", (ev) => {
  if (!["ArrowLeft", "ArrowRight"].includes(ev.key)) return;
  const abas = $$(".abas [role=tab]").filter((b) => !b.hidden);
  const i = abas.indexOf(document.activeElement);
  const prox = abas[(i + (ev.key === "ArrowRight" ? 1 : -1) + abas.length) % abas.length];
  prox.focus(); trocarAba(prox.dataset.aba);
});

/* ------------------------------------------------------------------ componentes */
function kpi({ rotulo, valor, sufixo, casas, texto, rodape, cor = "amarelo", destaque }) {
  const id = `k${Math.random().toString(36).slice(2, 8)}`;
  const html = `<article class="cartao-vidro kpi brilho c-${cor} revelar ${destaque ? "destaque-kpi" : ""}">
      <span class="kpi-rotulo"><i></i>${esc(rotulo)}</span>
      ${texto !== undefined ? `<div class="kpi-texto">${esc(texto)}</div>` : `<div class="kpi-valor" id="${id}">0</div>`}
      ${rodape ? `<div class="kpi-rodape">${esc(rodape)}</div>` : ""}
    </article>`;
  return { html, animar: () => texto === undefined && animarNumero(document.getElementById(id), valor, { casas, sufixo }) };
}
function montarKpis(alvo, lista) {
  const cartoes = lista.map(kpi);
  alvo.innerHTML = cartoes.map((c) => c.html).join("");
  cartoes.forEach((c) => c.animar());
  revelar(alvo);
}

function anel(pct) {
  const r = 46, comp = 2 * Math.PI * r;
  return `<svg class="anel" viewBox="0 0 112 112" aria-hidden="true">
      <defs><linearGradient id="grad-anel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFCC00"/><stop offset="1" stop-color="#FF9E1F"/></linearGradient></defs>
      <circle class="trilho" cx="56" cy="56" r="${r}"/>
      <circle class="progresso" cx="56" cy="56" r="${r}" stroke-dasharray="${comp}" stroke-dashoffset="${comp}" data-alvo="${comp * (1 - pct / 100)}"/>
    </svg>`;
}

function vazio(titulo, texto) { return `<div class="vazio"><div><b>${esc(titulo)}</b>${esc(texto)}</div></div>`; }

/* gráfico de linhas/área em SVG */
function grafico(alvo, dados, series) {
  if (!dados.length || dados.every((d) => series.every((s) => !d[s.chave]))) {
    alvo.innerHTML = vazio("Sem atividade no período", "Assim que houver registros, o gráfico aparece aqui.");
    return;
  }
  const L = alvo.clientWidth || 600, A = alvo.clientHeight || 260, m = { t: 16, r: 12, b: 28, l: 34 };
  const w = L - m.l - m.r, h = A - m.t - m.b;
  const max = Math.max(1, ...dados.flatMap((d) => series.map((s) => d[s.chave])));
  const topo = Math.ceil(max * 1.15);
  const x = (i) => m.l + (dados.length === 1 ? w / 2 : (i * w) / (dados.length - 1));
  const y = (v) => m.t + h - (v / topo) * h;
  const curva = (pts) => pts.map((p, i) => {
    if (!i) return `M${p[0]},${p[1]}`;
    const a = pts[i - 1], cx = (a[0] + p[0]) / 2;
    return `C${cx},${a[1]} ${cx},${p[1]} ${p[0]},${p[1]}`;
  }).join("");
  const grades = [0, .25, .5, .75, 1].map((f) => {
    const v = Math.round(topo * f);
    return `<line class="linha-grade" x1="${m.l}" x2="${L - m.r}" y1="${y(v)}" y2="${y(v)}"/><text class="eixo" x="${m.l - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
  }).join("");
  const passoRot = Math.ceil(dados.length / 7);
  const rotulos = dados.map((d, i) => i % passoRot === 0 || i === dados.length - 1
    ? `<text class="eixo" x="${x(i)}" y="${A - 6}" text-anchor="middle">${diaCurto(d.dia)}</text>` : "").join("");
  const defs = series.map((s, k) => `<linearGradient id="ga${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s.cor}" stop-opacity=".35"/><stop offset="1" stop-color="${s.cor}" stop-opacity="0"/></linearGradient>`).join("");
  const caminhos = series.map((s, k) => {
    const pts = dados.map((d, i) => [x(i), y(d[s.chave])]);
    const linha = curva(pts);
    return `<path class="area" d="${linha}L${x(dados.length - 1)},${m.t + h}L${x(0)},${m.t + h}Z" fill="url(#ga${k})"/>
            <path class="traco" d="${linha}" stroke="${s.cor}"/>`;
  }).join("");
  const colunas = dados.map((d, i) => `<g class="coluna" data-i="${i}">
      <rect class="alvo" x="${x(i) - w / dados.length / 2}" y="${m.t}" width="${w / dados.length}" height="${h}" rx="6"/>
      ${series.map((s) => `<circle class="ponto" cx="${x(i)}" cy="${y(d[s.chave])}" r="4.5" fill="${s.cor}" stroke="#000" stroke-width="2"/>`).join("")}
    </g>`).join("");
  alvo.innerHTML = `<svg viewBox="0 0 ${L} ${A}" role="img" aria-label="Gráfico dos últimos ${dados.length} dias"><defs>${defs}</defs>${grades}${caminhos}${colunas}${rotulos}</svg><div class="dica" hidden></div>`;
  $$(".traco", alvo).forEach((p) => p.style.setProperty("--comp", p.getTotalLength()));
  const dica = $(".dica", alvo);
  $$(".coluna", alvo).forEach((g) => {
    g.addEventListener("pointerenter", () => {
      const d = dados[g.dataset.i];
      dica.innerHTML = `<b>${diaCurto(d.dia)}</b>${series.map((s) => `${esc(s.nome)}: <strong>${num(d[s.chave])}</strong>`).join("<br>")}`;
      dica.style.left = `${(x(+g.dataset.i) / L) * 100}%`;
      dica.style.top = `${(y(Math.max(...series.map((s) => d[s.chave]))) / A) * 100}%`;
      dica.hidden = false;
    });
    g.addEventListener("pointerleave", () => { dica.hidden = true; });
  });
}

/* janela de diálogo */
function dialogo({ titulo, corpo, botao = "Salvar", salvar }) {
  const d = $("#dialogo"), f = $("#dialogo-form");
  $("#dialogo-titulo").textContent = titulo;
  $("#dialogo-corpo").innerHTML = corpo;
  $("#dialogo-erro").textContent = "";
  $("#dialogo-ok").textContent = botao;
  const aoEnviar = async (ev) => {
    ev.preventDefault();
    $("#dialogo-ok").disabled = true;
    try { await salvar(f); d.close(); f.removeEventListener("submit", aoEnviar); }
    catch (e) { $("#dialogo-erro").textContent = e.message; }
    finally { $("#dialogo-ok").disabled = false; }
  };
  f.addEventListener("submit", aoEnviar);
  d.addEventListener("close", () => f.removeEventListener("submit", aoEnviar), { once: true });
  d.showModal();
  $("input, select", d)?.focus();
}

$("#dialogo-cancelar").addEventListener("click", () => $("#dialogo").close());

/* ------------------------------------------------------------------ VISÃO GERAL */
let visaoCache = null;
async function carregarVisao(silencioso) {
  if (!silencioso && !visaoCache) $("#kpis-controle").innerHTML = Array(5).fill('<div class="cartao-vidro kpi"><div class="esqueleto"></div><div class="esqueleto"></div></div>').join("");
  try { visaoCache = await api("GET", "/api/visao-geral"); } catch (e) { if (!silencioso) aviso(e.message, "erro"); return; }
  const { controle, comandos, serie } = visaoCache;

  if (!controle || controle.erro) {
    $("#hero-numero").textContent = "—";
    $("#hero-selo").className = "selo"; $("#hero-selo").textContent = controle?.erro ? "Base de controle ilegível" : "Sem base de controle";
    $("#hero-atualizado").textContent = controle?.erro || "Assim que o robô gerar a primeira conferência, os números aparecem aqui.";
    $("#kpis-controle").innerHTML = vazio("Nenhuma conferência encontrada", "Verifique a pasta configurada em pasta_validacoes.");
  } else {
    const pct = controle.total ? (controle.encontradas * 100) / controle.total : 0;
    animarNumero($("#hero-numero"), pct, { casas: 1, sufixo: "%" });
    const problemas = controle.nao_encontradas + controle.erros + controle.sem_nfo;
    $("#hero-selo").className = `selo ${problemas ? "atencao" : "ok"}`;
    $("#hero-selo").textContent = problemas ? `Atenção: ${num(problemas)} ${problemas === 1 ? "nota precisa" : "notas precisam"} de ação` : "Tudo certo";
    $("#hero-atualizado").textContent = `Última conferência ${haQuanto(controle.atualizado_em)} · ${dataHora(controle.atualizado_em)}`;

    const alvo = $("#kpis-controle");
    const outros = [
      { rotulo: "Notas conferidas", valor: controle.total, cor: "amarelo", rodape: `${num(controle.transportes)} transportes` },
      { rotulo: "Encontradas", valor: controle.encontradas, cor: "azul", rodape: "Batem com o carregamento" },
      { rotulo: "Não encontradas", valor: controle.nao_encontradas, cor: "vermelho", rodape: "Fora do carregamento" },
      { rotulo: "Sem NFO / Erro", valor: controle.sem_nfo + controle.erros, cor: "violeta", rodape: `${num(controle.sem_nfo)} sem NFO · ${num(controle.erros)} erros` },
    ].map(kpi);
    alvo.innerHTML = `<article class="cartao-vidro kpi kpi-largo brilho destaque-kpi revelar c-amarelo"><span class="kpi-rotulo"><i></i>Conformidade</span>
        <div class="kpi-anel">${anel(pct)}<div><div class="kpi-valor" id="k-conf">0</div><div class="kpi-rodape">${num(controle.encontradas)} de ${num(controle.total)} notas</div></div></div></article>`
      + outros.map((c) => c.html).join("");
    animarNumero($("#k-conf"), pct, { casas: 1, sufixo: "%" });
    outros.forEach((c) => c.animar());
    requestAnimationFrame(() => requestAnimationFrame(() => $$(".anel .progresso", alvo).forEach((c) => { c.style.strokeDashoffset = c.dataset.alvo; })));
    revelar(alvo);
    $("#div-sub").textContent = `Base ${controle.arquivo} · ${num(controle.divergencias.length)} itens`;
  }
  desenharDivergencias();
  desenharTransportes();
  grafico($("#grafico-atividade"), serie, [{ chave: "concluido", cor: "#B2DEF3", nome: "Concluídos" }, { chave: "erro", cor: "#FF4D57", nome: "Erros" }]);
  desenharTop($("#top-ocorrencias"), comandos.top_ocorrencias);
}

function desenharTop(alvo, top) {
  if (!top.length) { alvo.innerHTML = vazio("Nenhuma ocorrência lançada ainda", "O ranking aparece após os primeiros comandos concluídos."); return; }
  const max = top[0].n;
  alvo.innerHTML = top.map((t) => `<div class="barra-linha"><div class="barra-topo"><b>${esc(t.nome)}</b><span>${num(t.n)}</span></div>
      <div class="barra-trilho"><div class="barra-cheia" data-pct="${(t.n * 100) / max}"></div></div></div>`).join("");
  requestAnimationFrame(() => requestAnimationFrame(() => $$(".barra-cheia", alvo).forEach((b) => { b.style.width = `${b.dataset.pct}%`; })));
}

function desenharDivergencias() {
  const t = $("#tabela-divergencias"), c = visaoCache?.controle;
  if (!c || c.erro) { t.innerHTML = `<tr><td>${vazio("Sem dados", "Nenhuma conferência disponível.")}</td></tr>`; return; }
  const q = $("#div-busca").value.replace(/\D/g, "");
  const linhas = c.divergencias.filter((d) => !q || d.transporte.includes(q) || d.nfo.includes(q));
  if (!c.divergencias.length) { t.innerHTML = `<tr><td>${vazio("Nenhuma divergência", "Todas as notas conferidas batem com os carregamentos.")}</td></tr>`; return; }
  t.innerHTML = `<thead><tr><th>Transporte</th><th>NFO</th><th>Status</th><th>Observação</th></tr></thead><tbody>${
    linhas.map((d) => `<tr><td class="num">${esc(d.transporte)}</td><td class="num">${esc(d.nfo || "—")}</td>
      <td><span class="etiqueta e-${slug(d.status)}">${esc(d.status)}</span></td><td class="fraco">${esc(d.obs || "—")}</td></tr>`).join("")
    || `<tr><td colspan="4" class="fraco">Nada encontrado para "${esc(q)}".</td></tr>`}</tbody>`;
}
$("#div-busca").addEventListener("input", desenharDivergencias);

function desenharTransportes() {
  const alvo = $("#grade-transportes"), c = visaoCache?.controle;
  if (!c || c.erro || !c.lista_transportes.length) { alvo.innerHTML = vazio("Sem transportes", "Nenhuma conferência disponível."); return; }
  alvo.innerHTML = c.lista_transportes.map((t) => {
    const pct = (t.ok * 100) / t.total, problema = t.ok < t.total;
    return `<div class="transporte ${problema ? "problema" : ""}"><div class="num">${esc(t.transporte)}</div>
      <p>${num(t.ok)} de ${num(t.total)} notas OK ${problema ? "· requer atenção" : ""}</p>
      <div class="mini-trilho"><div class="mini-cheio" data-pct="${pct}"></div></div></div>`;
  }).join("");
  requestAnimationFrame(() => requestAnimationFrame(() => $$(".mini-cheio", alvo).forEach((b) => { b.style.width = `${b.dataset.pct}%`; })));
}

/* ------------------------------------------------------------------ CENTRAL DE COMANDO */
const podeComandar = () => ["membro", "adm"].includes(estado.eu?.papel);

async function carregarComando() {
  const pode = podeComandar();
  $("#bloqueio-comando").hidden = pode;
  $("#campos-comando").disabled = !pode;
  if (!estado.opcoes) {
    try { estado.opcoes = await api("GET", "/api/comandos/opcoes"); } catch (e) { aviso(e.message, "erro"); return; }
    $("#lista-transportes").innerHTML = estado.opcoes.transportes.map((t) => `<option value="${esc(t)}"></option>`).join("");
    $("#chips-ocorrencia").innerHTML = estado.opcoes.ocorrencias.map((o) =>
      `<button type="button" class="chip" role="radio" aria-checked="false" data-codigo="${esc(o.codigo)}" title="${esc(o.nome)}">${esc(o.codigo)}</button>`).join("");
  }
  estado.filaIds = null;
  carregarFila();
}

$("#form-comando [name=transporte]").addEventListener("input", (ev) => { ev.target.value = ev.target.value.replace(/\D/g, ""); });
$("#form-comando [name=nota]").addEventListener("input", (ev) => { ev.target.value = ev.target.value.replace(/\D/g, ""); });
$("#form-comando [name=ocorrencia]").addEventListener("input", (ev) => {
  ev.target.value = ev.target.value.replace(/\D/g, "");
  $$(".chip").forEach((c) => c.setAttribute("aria-checked", String(c.dataset.codigo === ev.target.value)));
});
$("#chips-ocorrencia").addEventListener("click", (ev) => {
  const c = ev.target.closest(".chip"); if (!c) return;
  $("#form-comando [name=ocorrencia]").value = c.dataset.codigo;
  $$(".chip").forEach((x) => x.setAttribute("aria-checked", String(x === c)));
});

function lerComando() {
  const f = $("#form-comando");
  const transp = f.transporte.value.replace(/\D/g, "");
  const dados = { transporte: transp, nota: f.nota.value.trim(), ocorrencia: f.ocorrencia.value.trim(), observacao: f.observacao.value.trim() };
  if (transp.length < 5) throw new Error("Informe o número do transporte (o carregamento que o RPA pesquisa no SAP).");
  if (!dados.nota) throw new Error("Informe o número da nota fiscal.");
  if (!dados.ocorrencia) throw new Error("Escolha ou digite o código da ocorrência.");
  return dados;
}

let comandoRevisado = null;
$("#form-comando").addEventListener("submit", (ev) => {
  ev.preventDefault();
  $("#comando-erro").textContent = "";
  try { comandoRevisado = lerComando(); } catch (e) { $("#comando-erro").textContent = e.message; return; }
  const nomeO = estado.opcoes.ocorrencias.find((o) => o.codigo === comandoRevisado.ocorrencia)?.nome;
  $("#revisao-dados").innerHTML = `<dt>Transporte</dt><dd>${esc(comandoRevisado.transporte)}</dd>
    <dt>Nota fiscal</dt><dd>${esc(comandoRevisado.nota)}</dd>
    <dt>Ocorrência</dt><dd>${esc(comandoRevisado.ocorrencia)}${nomeO ? ` · ${esc(nomeO)}` : ""}</dd>
    ${comandoRevisado.observacao ? `<dt>Observação</dt><dd>${esc(comandoRevisado.observacao)}</dd>` : ""}`;
  $("#campos-comando").hidden = true; $("#revisao").hidden = false;
  $$(".passos i")[1].classList.add("ativo");
  $("#btn-enviar").focus();
});
function voltarFormulario() {
  $("#revisao").hidden = true; $("#campos-comando").hidden = false;
  $$(".passos i")[1].classList.remove("ativo");
}
$("#btn-voltar").addEventListener("click", voltarFormulario);
$("#btn-enviar").addEventListener("click", async () => {
  const b = $("#btn-enviar"); b.disabled = true;
  try {
    const c = await api("POST", "/api/comandos", comandoRevisado);
    aviso(`Comando #${c.id} enviado à fila do RPA.`);
    const f = $("#form-comando");
    f.nota.value = ""; f.observacao.value = "";
    voltarFormulario();
    f.nota.focus();
    carregarFila();
  } catch (e) { voltarFormulario(); $("#comando-erro").textContent = e.message; }
  finally { b.disabled = false; }
});

let buscaTimer;
$("#fila-busca").addEventListener("input", () => { clearTimeout(buscaTimer); buscaTimer = setTimeout(() => carregarFila(), 300); });
$("#fila-status").addEventListener("change", () => carregarFila());

async function carregarFila(silencioso) {
  const p = new URLSearchParams({ status: $("#fila-status").value, q: $("#fila-busca").value });
  let r;
  try { r = await api("GET", `/api/comandos?${p}`); } catch (e) { if (!silencioso) aviso(e.message, "erro"); return; }
  const s = r.resumo, top = s.top_ocorrencias[0];
  const assinatura = JSON.stringify(s);
  if (!silencioso || estado.resumoFila !== assinatura) {
    estado.resumoFila = assinatura;
    montarKpis($("#kpis-comando"), [
      { rotulo: "Ocorrências inseridas", valor: s.concluidos, cor: "azul", rodape: "Concluídas pelo RPA", destaque: true },
      { rotulo: "Notas com erro", valor: s.erros, cor: "vermelho", rodape: "Precisam de revisão" },
      { rotulo: "Mais lançada", texto: top ? top.nome : "—", cor: "amarelo", rodape: top ? `${num(top.n)} lançamentos` : "Sem lançamentos ainda" },
      { rotulo: "Na fila agora", valor: s.pendentes + s.executando, cor: "violeta", rodape: `${num(s.executando)} em execução` },
      { rotulo: "Taxa de sucesso", valor: s.taxa_sucesso ?? 0, casas: 1, sufixo: "%", cor: "azul", rodape: s.tempo_medio_s ? `Tempo médio ${num(s.tempo_medio_s, 0)} s por nota` : "Aguardando execuções" },
    ]);
  }
  const ids = new Set(r.itens.map((i) => i.id));
  const novos = estado.filaIds ? r.itens.filter((i) => !estado.filaIds.has(i.id)).map((i) => i.id) : [];
  estado.filaIds = ids;
  const eu = estado.eu, adm = eu.papel === "adm";
  $("#fila").innerHTML = r.itens.map((c) => {
    const acoes = [];
    if (c.status === "pendente" && (adm || (eu.papel === "membro" && c.usuario_id === eu.id))) acoes.push(`<button class="botao pequeno perigo" data-acao="cancelar" data-id="${c.id}">Cancelar</button>`);
    if (c.status === "pendente" && adm) acoes.push(`<button class="botao pequeno" data-acao="editar" data-id="${c.id}">Editar</button>`);
    if (["erro", "cancelado", "executando"].includes(c.status) && adm) acoes.push(`<button class="botao pequeno" data-acao="reenviar" data-id="${c.id}">Reenviar</button>`);
    return `<li class="item-fila ${novos.includes(c.id) ? "novo" : ""}">
        <div class="codigo" title="${esc(c.nome_ocorrencia)}">${esc(c.ocorrencia)}</div>
        <div><h4>NF ${esc(c.nota)} <span class="etiqueta e-${c.status}">${STATUS_CMD[c.status]}</span></h4>
          <p>#${c.id} · Transporte ${esc(c.transporte)} · por ${esc(c.autor)} · ${esc(haQuanto(c.criado_em))}${c.editor ? ` · editado por ${esc(c.editor)}` : ""}</p>
          ${c.observacao ? `<p>“${esc(c.observacao)}”</p>` : ""}
          ${c.mensagem ? `<p class="msg ${c.status === "concluido" ? "ok" : ""}">${esc(c.mensagem)}</p>` : ""}</div>
        <div class="item-acoes">${acoes.join("")}</div></li>`;
  }).join("") || `<li>${vazio("A fila está vazia", podeComandar() ? "Envie o primeiro comando pelo painel ao lado." : "Nenhum comando registrado com esses filtros.")}</li>`;
}

$("#fila").addEventListener("click", async (ev) => {
  const b = ev.target.closest("[data-acao]"); if (!b) return;
  const id = +b.dataset.id, acao = b.dataset.acao;
  if (acao === "editar") {
    const c = (await api("GET", `/api/comandos?q=`)).itens.find((i) => i.id === id);
    if (!c) return;
    dialogo({
      titulo: `Editar comando #${id}`,
      corpo: `<label class="campo"><span>Número do transporte</span><input name="transporte" value="${esc(c.transporte)}" inputmode="numeric" maxlength="12"></label>
        <label class="campo"><span>Nota fiscal</span><input name="nota" value="${esc(c.nota)}" inputmode="numeric" maxlength="12"></label>
        <label class="campo"><span>Ocorrência</span><input name="ocorrencia" value="${esc(c.ocorrencia)}" inputmode="numeric" maxlength="4"></label>
        <label class="campo"><span>Observação</span><textarea name="observacao" maxlength="300">${esc(c.observacao || "")}</textarea></label>`,
      salvar: async (f) => {
        await api("PATCH", `/api/comandos/${id}`, { acao: "editar", transporte: f.transporte.value, nota: f.nota.value, ocorrencia: f.ocorrencia.value, observacao: f.observacao.value });
        aviso(`Comando #${id} atualizado.`); carregarFila();
      },
    });
    return;
  }
  if (acao === "cancelar" && !confirm(`Cancelar o comando #${id}?`)) return;
  b.disabled = true;
  try { await api("PATCH", `/api/comandos/${id}`, { acao }); aviso(acao === "cancelar" ? `Comando #${id} cancelado.` : `Comando #${id} voltou para a fila.`); carregarFila(); }
  catch (e) { aviso(e.message, "erro"); b.disabled = false; }
});

async function atualizarRpa() {
  try {
    const r = await api("GET", "/api/rpa/status");
    const el = $("#rpa-status");
    el.classList.toggle("online", r.online);
    el.title = r.online ? "Robô online" : `Robô offline${r.ultimo_sinal ? ` · último sinal ${dataHora(r.ultimo_sinal)}` : ""}`;
    $("b", el).textContent = r.online ? "RPA online" : "RPA offline";
  } catch { /* sessão tratada em api() */ }
}

/* ------------------------------------------------------------------ AUDITORIA */
const EVENTOS = {
  login: ["Entrou no site", "azul"], logout: ["Saiu do site", "cinza"], login_falhou: ["Falha de login", "vermelho"],
  input_manual: ["Input manual enviado", "amarelo"], comando_cancelado: ["Comando cancelado", "cinza"],
  comando_editado: ["Comando editado", "violeta"], comando_reenviado: ["Comando reenviado", "violeta"],
  rpa_concluido: ["RPA concluiu um lançamento", "azul"], rpa_erro: ["RPA falhou em um lançamento", "vermelho"],
  usuario_criado: ["Usuário criado", "amarelo"], usuario_alterado: ["Usuário alterado", "amarelo"],
  senha_alterada: ["Senha alterada", "violeta"], acesso_negado: ["Acesso negado", "vermelho"],
};

async function carregarAuditoria() {
  if (estado.eu.papel !== "adm") return;
  try { estado.auditoria = await api("GET", "/api/auditoria"); } catch (e) { aviso(e.message, "erro"); return; }
  const { resumo, acessos, usuarios } = estado.auditoria;
  montarKpis($("#kpis-auditoria"), [
    { rotulo: "Acessos hoje", valor: resumo.acessos_hoje, cor: "amarelo", destaque: true, rodape: `${num(resumo.usuarios_hoje)} pessoas diferentes` },
    { rotulo: "Inputs manuais hoje", valor: resumo.inputs_hoje, cor: "azul", rodape: "Comandos enviados ao RPA" },
    { rotulo: "Falhas de login hoje", valor: resumo.falhas_hoje, cor: "vermelho", rodape: "5 falhas bloqueiam por 5 min" },
    { rotulo: "Contas ativas", valor: usuarios.filter((u) => u.ativo).length, cor: "violeta", rodape: `${num(usuarios.filter((u) => !u.ativo).length)} desativadas` },
  ]);
  grafico($("#grafico-acessos"), acessos, [{ chave: "n", cor: "#FFCC00", nome: "Acessos" }]);
  $("#niveis").innerHTML = ["adm", "membro", "visualizador"].map((p) => `<div class="nivel"><div><span class="etiqueta e-${p}">${PAPEL[p]}</span>
      <p>${{ adm: "Comandos, edição e auditoria", membro: "Visualiza e envia comandos", visualizador: "Somente visualização" }[p]}</p></div><b>${num(resumo.papeis[p])}</b></div>`).join("");
  desenharUsuarios();
  desenharEventos();
}

function desenharUsuarios() {
  const eu = estado.eu;
  $("#tabela-usuarios").innerHTML = `<thead><tr><th>Pessoa</th><th>Nível</th><th>Situação</th><th>Último acesso</th><th>Acessos</th><th>Inputs manuais</th><th>Falhas login</th><th></th></tr></thead><tbody>${
    estado.auditoria.usuarios.map((u) => `<tr>
      <td><b>${esc(u.nome)}</b><div class="fraco">${esc(u.usuario)}</div></td>
      <td><select data-papel="${u.id}" aria-label="Nível de ${esc(u.nome)}" ${u.id === eu.id ? "disabled" : ""}>
        ${["visualizador", "membro", "adm"].map((p) => `<option value="${p}" ${p === u.papel ? "selected" : ""}>${PAPEL[p]}</option>`).join("")}</select></td>
      <td><span class="etiqueta ${u.ativo ? "e-ok" : "e-inativo"}">${u.ativo ? "Ativo" : "Desativado"}</span></td>
      <td class="fraco">${esc(u.ultimo_login ? haQuanto(u.ultimo_login) : "Nunca entrou")}</td>
      <td class="num">${num(u.total_logins)}</td>
      <td class="num">${num(u.inputs)}${u.inputs_erro ? ` <span class="fraco">(${num(u.inputs_erro)} erro)</span>` : ""}</td>
      <td class="num">${num(u.falhas_login)}</td>
      <td><div class="item-acoes"><button class="botao pequeno" data-senha="${u.id}">Redefinir senha</button>
        ${u.id === eu.id ? "" : `<button class="botao pequeno ${u.ativo ? "perigo" : ""}" data-ativo="${u.id}" data-valor="${u.ativo ? 0 : 1}">${u.ativo ? "Desativar" : "Reativar"}</button>`}</div></td>
    </tr>`).join("")}</tbody>`;
}

async function alterarUsuario(id, corpo, msg) {
  try { await api("PATCH", `/api/usuarios/${id}`, corpo); aviso(msg); carregarAuditoria(); }
  catch (e) { aviso(e.message, "erro"); carregarAuditoria(); }
}
$("#tabela-usuarios").addEventListener("change", (ev) => {
  const s = ev.target.closest("[data-papel]"); if (!s) return;
  alterarUsuario(+s.dataset.papel, { papel: s.value }, `Nível alterado para ${PAPEL[s.value]}. A pessoa precisará entrar de novo.`);
});
$("#tabela-usuarios").addEventListener("click", (ev) => {
  const a = ev.target.closest("[data-ativo]");
  if (a) { alterarUsuario(+a.dataset.ativo, { ativo: !!+a.dataset.valor }, +a.dataset.valor ? "Conta reativada." : "Conta desativada."); return; }
  const s = ev.target.closest("[data-senha]");
  if (s) dialogo({
    titulo: "Redefinir senha", botao: "Redefinir",
    corpo: `<label class="campo"><span>Nova senha (8+ caracteres, letras e números)</span><input type="password" name="senha" autocomplete="new-password" required></label>`,
    salvar: async (f) => { await api("PATCH", `/api/usuarios/${s.dataset.senha}`, { senha: f.senha.value }); aviso("Senha redefinida. Avise a pessoa por um canal seguro."); carregarAuditoria(); },
  });
});
$("#btn-novo-usuario").addEventListener("click", () => dialogo({
  titulo: "Novo usuário", botao: "Criar",
  corpo: `<label class="campo"><span>Nome completo</span><input name="nome" required maxlength="80"></label>
    <label class="campo"><span>Usuário (login)</span><input name="usuario" required maxlength="40" autocomplete="off" spellcheck="false"></label>
    <label class="campo"><span>Nível de acesso</span><select name="papel"><option value="visualizador">Visualizador — somente visualizar</option>
      <option value="membro" selected>Membro — visualizar e enviar comandos</option><option value="adm">Administrador — tudo, inclusive auditoria</option></select></label>
    <label class="campo"><span>Senha inicial</span><input type="password" name="senha" autocomplete="new-password" required></label>`,
  salvar: async (f) => {
    await api("POST", "/api/usuarios", { nome: f.nome.value, usuario: f.usuario.value, papel: f.papel.value, senha: f.senha.value });
    aviso(`Usuário ${f.usuario.value} criado.`); carregarAuditoria();
  },
}));

function desenharEventos() {
  const filtro = $("#evt-tipo").value;
  const lista = estado.auditoria.eventos.filter((e) => !filtro || e.tipo === filtro || e.tipo.startsWith(filtro));
  $("#linha-tempo").innerHTML = lista.map((e) => {
    const [titulo, cor] = EVENTOS[e.tipo] || [e.tipo, "cinza"];
    return `<li class="evento ev-${cor}"><time datetime="${esc(e.em)}">${esc(dataHora(e.em))}</time>
      <div><b>${esc(titulo)}</b><p>${esc(e.nome || (e.tipo.startsWith("rpa") ? "Robô" : "Desconhecido"))}${e.papel ? ` · ${esc(PAPEL[e.papel])}` : ""}${e.detalhe ? ` · ${esc(e.detalhe)}` : ""}${e.ip ? ` · ${esc(e.ip)}` : ""}</p></div></li>`;
  }).join("") || `<li>${vazio("Nenhum evento", "Nada registrado com esse filtro.")}</li>`;
}
$("#evt-tipo").addEventListener("change", desenharEventos);

/* ------------------------------------------------------------------ início */
(async () => {
  try { estado.eu = await api("GET", "/api/eu"); entrarNoApp(); }
  catch { mostrarLogin(); }
})();
