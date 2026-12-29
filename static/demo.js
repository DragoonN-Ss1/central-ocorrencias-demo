/* Modo demonstração: faz o papel do servidor (app.py) dentro do navegador, com dados fictícios.
   Nada sai da página; um robô simulado processa a fila a cada poucos segundos. */
"use strict";
(() => {
  let semente = 42;
  const acaso = () => ((semente = (semente * 16807) % 2147483647) / 2147483647);
  const sorteia = (lista) => lista[Math.floor(acaso() * lista.length)];
  const agoraIso = (d = new Date()) => {
    const p = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
  };
  const menos = (min) => agoraIso(new Date(Date.now() - min * 60000));

  const TRANSPORTES = Array.from({ length: 16 }, (_, t) => String(254300000 + t * 137));
  const OCORR = [{ codigo: "603", nome: "Lançar 603" }, { codigo: "612", nome: "Lançar 612" }, { codigo: "614", nome: "Lançar 614" }];
  const nomeOc = (c) => (OCORR.find((o) => o.codigo === c) || {}).nome || `Ocorrência ${c}`;

  const usuarios = [
    { id: 1, nome: "Carla Mendes", usuario: "adm", papel: "adm", ativo: 1, criado_em: menos(43200), ultimo_login: menos(30), total_logins: 58, falhas: 0 },
    { id: 2, nome: "Rafael Souza", usuario: "membro", papel: "membro", ativo: 1, criado_em: menos(40000), ultimo_login: menos(95), total_logins: 41, falhas: 0 },
    { id: 3, nome: "Júlia Prado", usuario: "visualizador", papel: "visualizador", ativo: 1, criado_em: menos(30000), ultimo_login: menos(300), total_logins: 17, falhas: 0 },
    { id: 4, nome: "Marcos Lima", usuario: "marcos", papel: "membro", ativo: 1, criado_em: menos(20000), ultimo_login: menos(1500), total_logins: 23, falhas: 0 },
    { id: 5, nome: "Paula Rocha", usuario: "paula", papel: "membro", ativo: 0, criado_em: menos(25000), ultimo_login: menos(9000), total_logins: 6, falhas: 0 },
  ];
  const eventos = [];
  const registra = (tipo, detalhe, uid, em) => eventos.push({ id: eventos.length + 1, em: em || agoraIso(), usuario_id: uid ?? null, tipo, detalhe: detalhe || "", ip: "10.0.0." + (uid || 50) });

  // comandos dos últimos 14 dias
  const comandos = [];
  for (let d = 13; d >= 0; d--) {
    const n = 3 + Math.floor(acaso() * 9);
    for (let k = 0; k < n; k++) {
      const criado = new Date(Date.now() - d * 86400000 - (8 + acaso() * 9) * 3600000);
      if (criado > new Date()) continue;
      const ok = acaso() > 0.13, autor = sorteia([2, 2, 4, 1]);
      const ini = new Date(criado.getTime() + 60000), fim = new Date(ini.getTime() + (25 + acaso() * 50) * 1000);
      comandos.push({ id: comandos.length + 1, criado_em: agoraIso(criado), usuario_id: autor, transporte: sorteia(TRANSPORTES),
        nota: String(10000 + Math.floor(acaso() * 9989999)), ocorrencia: sorteia(["603", "603", "603", "612", "612", "614"]), observacao: "",
        status: ok ? "concluido" : "erro", iniciado_em: agoraIso(ini), finalizado_em: agoraIso(fim),
        mensagem: ok ? "Ocorrência lançada no SAP." : sorteia(["SAP: nota não pertence ao carregamento", "SAP: ocorrência já lançada para a nota"]),
        editado_por: null, editado_em: null });
      registra("input_manual", `#${comandos.length} NF ${comandos[comandos.length - 1].nota}`, autor, agoraIso(criado));
    }
  }
  for (let i = 0; i < 1; i++) comandos.push({ id: comandos.length + 1, criado_em: menos(2 - i), usuario_id: 2, transporte: TRANSPORTES[3],
    nota: String(52000 + i * 731), ocorrencia: "603", observacao: i ? "Cliente confirmou recusa" : "", status: "pendente", iniciado_em: null,
    finalizado_em: null, mensagem: null, editado_por: null, editado_em: null });
  for (const u of usuarios) for (let i = 0; i < 6; i++) registra("login", "", u.id, menos(Math.floor(acaso() * 20000) + 10));
  registra("login_falhou", "", 3, menos(400)); registra("usuario_alterado", "paula: desativado", 1, menos(9000));
  eventos.sort((a, b) => a.em.localeCompare(b.em)).forEach((e, i) => { e.id = i + 1; });

  // base de controle (resultado da conferência)
  const linhas = [];
  for (let t = 0; t < 16; t++) {
    const tr = TRANSPORTES[t];
    for (let k = 0; k < 2 + Math.floor(acaso() * 4); k++) {
      const st = acaso() < 0.84 ? "Encontrada" : sorteia(["Não encontrada", "Não encontrada", "Sem NFO na base", "Erro"]);
      linhas.push({ transporte: tr, nfo: st === "Sem NFO na base" ? "" : String(10000 + Math.floor(acaso() * 999999)), status: st,
        obs: st === "Erro" ? "Portal respondeu 'não encontrado/inválido'" : "" });
    }
  }
  const controle = () => {
    const c = (s) => linhas.filter((l) => l.status === s).length;
    const porT = {};
    linhas.forEach((l) => { const t = porT[l.transporte] ||= { transporte: l.transporte, total: 0, ok: 0 }; t.total++; t.ok += l.status === "Encontrada"; });
    return { arquivo: "validacao_demo.xlsx", atualizado_em: menos(42), total: linhas.length, encontradas: c("Encontrada"),
      nao_encontradas: c("Não encontrada"), sem_nfo: c("Sem NFO na base"), erros: c("Erro"), transportes: Object.keys(porT).length,
      divergencias: linhas.filter((l) => l.status !== "Encontrada"),
      lista_transportes: Object.values(porT).sort((a, b) => (a.ok === a.total) - (b.ok === b.total) || a.transporte.localeCompare(b.transporte)) };
  };

  // ---------------------------------------------------------------- regras (iguais ao app.py)
  let sessao = null;
  try { sessao = JSON.parse(sessionStorage.getItem("demo-sessao") || "null"); } catch { /* sem armazenamento */ }
  const salvaSessao = () => { try { sessionStorage.setItem("demo-sessao", JSON.stringify(sessao)); } catch { /* ok */ } };
  const eu = () => usuarios.find((u) => u.id === sessao && u.ativo);
  const perfil = (u) => ({ id: u.id, nome: u.nome, usuario: u.usuario, papel: u.papel });

  function stats() {
    const c = (s) => comandos.filter((x) => x.status === s).length;
    const conc = comandos.filter((x) => x.status === "concluido");
    const top = {}; conc.forEach((x) => { top[x.ocorrencia] = (top[x.ocorrencia] || 0) + 1; });
    const fin = comandos.filter((x) => ["concluido", "erro"].includes(x.status) && x.iniciado_em);
    const tempo = fin.length ? fin.reduce((s, x) => s + (new Date(x.finalizado_em) - new Date(x.iniciado_em)) / 1000, 0) / fin.length : null;
    const finalizados = c("concluido") + c("erro");
    return { concluidos: c("concluido"), erros: c("erro"), pendentes: c("pendente"), executando: c("executando"), cancelados: c("cancelado"),
      taxa_sucesso: finalizados ? Math.round((c("concluido") * 1000) / finalizados) / 10 : null, tempo_medio_s: tempo && Math.round(tempo * 10) / 10,
      top_ocorrencias: Object.entries(top).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([o, n]) => ({ ocorrencia: o, n, nome: nomeOc(o) })) };
  }
  function serie(dias, filtro, chaves) {
    const out = [];
    for (let i = dias - 1; i >= 0; i--) {
      const dia = agoraIso(new Date(Date.now() - i * 86400000)).slice(0, 10);
      out.push({ dia, ...chaves(filtro(dia)) });
    }
    return out;
  }
  const cmdOut = (c) => ({ ...c, nome_ocorrencia: nomeOc(c.ocorrencia), autor: usuarios.find((u) => u.id === c.usuario_id)?.nome,
    editor: usuarios.find((u) => u.id === c.editado_por)?.nome || null });
  function validar(d) {
    const s = (v) => String(v || "").replace(/\D/g, "");
    const t = s(d.transporte), n = s(d.nota), o = s(d.ocorrencia);
    if (t.length < 5 || t.length > 12) return [null, "Número do transporte: informe só números (5 a 12 dígitos)."];
    if (n.length < 1 || n.length > 12) return [null, "Nota fiscal: informe só números (até 12 dígitos)."];
    if (o.length < 1 || o.length > 4) return [null, "Ocorrência: informe o código (ex.: 603)."];
    return [{ transporte: t, nota: n.replace(/^0+/, "") || "0", ocorrencia: o, observacao: String(d.observacao || "").trim().slice(0, 300) }, null];
  }

  function rota(metodo, url, corpo) {
    const u = new URL(url, location.href), p = u.pathname.replace(/^.*\/api\//, "/api/");
    const me = eu();
    if (p === "/api/login") {
      const alvo = usuarios.find((x) => x.usuario.toLowerCase() === String(corpo.usuario || "").toLowerCase());
      if (!alvo || !alvo.ativo || corpo.senha !== "demo") { registra("login_falhou", "", alvo?.id); return [401, { erro: "Usuário ou senha inválidos. Na demonstração a senha é demo." }]; }
      sessao = alvo.id; salvaSessao(); alvo.ultimo_login = agoraIso(); alvo.total_logins++; registra("login", "", alvo.id);
      return [200, perfil(alvo)];
    }
    if (p === "/api/logout") { if (me) registra("logout", "", me.id); sessao = null; salvaSessao(); return [200, { ok: true }]; }
    if (!me) return [401, { erro: "Sessão expirada. Entre novamente." }];
    const so = (...papeis) => papeis.includes(me.papel);
    const negado = () => { registra("acesso_negado", p, me.id); return [403, { erro: "Seu nível de acesso não permite esta ação." }]; };

    if (p === "/api/eu") return [200, perfil(me)];
    if (p === "/api/eu/senha") return [200, { ok: true }];
    if (p === "/api/rpa/status") return [200, { online: true, ultimo_sinal: agoraIso() }];
    if (p === "/api/visao-geral") return [200, { controle: controle(), comandos: stats(), ultima_execucao_rpa: menos(1),
      serie: serie(14, (dia) => comandos.filter((c) => c.criado_em.startsWith(dia)),
        (l) => ({ concluido: l.filter((c) => c.status === "concluido").length, erro: l.filter((c) => c.status === "erro").length, total: l.length })) }];
    if (p === "/api/comandos/opcoes") return [200, { transportes: TRANSPORTES, ocorrencias: OCORR }];
    if (p === "/api/comandos" && metodo === "GET") {
      const st = u.searchParams.get("status"), q = (u.searchParams.get("q") || "").replace(/\W/g, "");
      const itens = comandos.filter((c) => (!st || c.status === st) && (!q || [c.nota, c.transporte, c.ocorrencia].some((v) => v.includes(q))))
        .sort((a, b) => b.id - a.id).slice(0, 200).map(cmdOut);
      return [200, { itens, resumo: stats() }];
    }
    if (p === "/api/comandos" && metodo === "POST") {
      if (!so("membro", "adm")) return negado();
      const [d, erro] = validar(corpo); if (erro) return [400, { erro }];
      const dup = comandos.find((c) => c.nota === d.nota && c.ocorrencia === d.ocorrencia && ["pendente", "executando"].includes(c.status));
      if (dup) return [409, { erro: `Já existe o comando #${dup.id} na fila para esta nota e ocorrência.` }];
      const c = { id: comandos.length + 1, criado_em: agoraIso(), usuario_id: me.id, ...d, status: "pendente", iniciado_em: null, finalizado_em: null, mensagem: null, editado_por: null, editado_em: null };
      comandos.push(c); registra("input_manual", `#${c.id} NF ${c.nota} ocorr. ${c.ocorrencia}`, me.id);
      return [201, cmdOut(c)];
    }
    let m = p.match(/^\/api\/comandos\/(\d+)$/);
    if (m && metodo === "PATCH") {
      if (!so("membro", "adm")) return negado();
      const c = comandos.find((x) => x.id === +m[1]); if (!c) return [404, { erro: "Comando não encontrado." }];
      const adm = me.papel === "adm";
      if (corpo.acao === "cancelar") {
        if (c.status !== "pendente") return [400, { erro: "Só dá para cancelar comandos pendentes." }];
        if (!adm && c.usuario_id !== me.id) return [403, { erro: "Membros só cancelam os próprios comandos." }];
        c.status = "cancelado"; registra("comando_cancelado", `#${c.id}`, me.id);
      } else if (corpo.acao === "reenviar") {
        if (!adm) return [403, { erro: "Só administradores reenviam comandos." }];
        Object.assign(c, { status: "pendente", iniciado_em: null, finalizado_em: null, mensagem: null }); registra("comando_reenviado", `#${c.id}`, me.id);
      } else if (corpo.acao === "editar") {
        if (!adm) return [403, { erro: "Só administradores editam comandos." }];
        if (c.status !== "pendente") return [400, { erro: "Só dá para editar comandos pendentes." }];
        const [d, erro] = validar(corpo); if (erro) return [400, { erro }];
        Object.assign(c, d); registra("comando_editado", `#${c.id}`, me.id);
      } else return [400, { erro: "Ação inválida." }];
      c.editado_por = me.id; c.editado_em = agoraIso();
      return [200, cmdOut(c)];
    }
    if (p === "/api/auditoria") {
      if (!so("adm")) return negado();
      const hoje = agoraIso().slice(0, 10);
      const evHoje = (t) => eventos.filter((e) => e.tipo === t && e.em.startsWith(hoje));
      return [200, {
        usuarios: usuarios.map((x) => ({ ...x, inputs: comandos.filter((c) => c.usuario_id === x.id).length,
          inputs_erro: comandos.filter((c) => c.usuario_id === x.id && c.status === "erro").length,
          falhas_login: eventos.filter((e) => e.usuario_id === x.id && e.tipo === "login_falhou").length }))
          .sort((a, b) => b.ativo - a.ativo || String(b.ultimo_login).localeCompare(String(a.ultimo_login))),
        eventos: eventos.slice().reverse().slice(0, 300).map((e) => { const x = usuarios.find((y) => y.id === e.usuario_id); return { ...e, nome: x?.nome || null, papel: x?.papel || null }; }),
        acessos: serie(14, (dia) => eventos.filter((e) => e.tipo === "login" && e.em.startsWith(dia)), (l) => ({ n: l.length })),
        resumo: { acessos_hoje: evHoje("login").length, usuarios_hoje: new Set(evHoje("login").map((e) => e.usuario_id)).size,
          inputs_hoje: comandos.filter((c) => c.criado_em.startsWith(hoje)).length, falhas_hoje: evHoje("login_falhou").length,
          papeis: Object.fromEntries(["visualizador", "membro", "adm"].map((x) => [x, usuarios.filter((y) => y.ativo && y.papel === x).length])) },
      }];
    }
    if (p === "/api/usuarios" && metodo === "POST") {
      if (!so("adm")) return negado();
      if (!corpo.nome || !/^[\w.\-@]{3,40}$/.test(corpo.usuario || "")) return [400, { erro: "Informe nome e um usuário (3–40 letras, números, . - _ @)." }];
      if (String(corpo.senha || "").length < 8 || !/\d/.test(corpo.senha) || !/[A-Za-z]/.test(corpo.senha)) return [400, { erro: "A senha precisa ter 8+ caracteres, com letras e números." }];
      if (usuarios.some((x) => x.usuario.toLowerCase() === corpo.usuario.toLowerCase())) return [409, { erro: "Esse usuário já existe." }];
      usuarios.push({ id: usuarios.length + 1, nome: corpo.nome, usuario: corpo.usuario, papel: corpo.papel, ativo: 1, criado_em: agoraIso(), ultimo_login: null, total_logins: 0, falhas: 0 });
      registra("usuario_criado", `${corpo.usuario} (${corpo.papel})`, me.id);
      return [201, { ok: true }];
    }
    m = p.match(/^\/api\/usuarios\/(\d+)$/);
    if (m && metodo === "PATCH") {
      if (!so("adm")) return negado();
      const x = usuarios.find((y) => y.id === +m[1]); if (!x) return [404, { erro: "Usuário não encontrado." }];
      if ("papel" in corpo) { if (x.id === me.id && corpo.papel !== "adm") return [400, { erro: "Você não pode tirar o seu próprio acesso de administrador." }]; x.papel = corpo.papel; }
      if ("ativo" in corpo) { if (x.id === me.id && !corpo.ativo) return [400, { erro: "Você não pode desativar a sua própria conta." }]; x.ativo = corpo.ativo ? 1 : 0; }
      registra("usuario_alterado", `${x.usuario}`, me.id);
      return [200, { ok: true }];
    }
    return [404, { erro: "Não encontrado" }];
  }

  const fetchOriginal = window.fetch.bind(window);
  window.fetch = async (url, op = {}) => {
    if (!String(url).includes("/api/")) return fetchOriginal(url, op);
    await new Promise((r) => setTimeout(r, 120 + Math.random() * 160)); // sensação de rede
    let corpo = {};
    try { corpo = op.body ? JSON.parse(op.body) : {}; } catch { /* sem corpo */ }
    const [status, dados] = rota((op.method || "GET").toUpperCase(), url, corpo);
    return new Response(JSON.stringify(dados), { status, headers: { "Content-Type": "application/json" } });
  };
  window.confirm = () => true; // a janela de confirmação nativa é bloqueada aqui

  // robô simulado: pega o mais antigo da fila e conclui depois de alguns segundos
  setInterval(() => {
    const exec = comandos.find((c) => c.status === "executando");
    if (exec) {
      const ok = Math.random() > 0.15;
      Object.assign(exec, { status: ok ? "concluido" : "erro", finalizado_em: agoraIso(),
        mensagem: ok ? `Ocorrência ${exec.ocorrencia} lançada no SAP.` : "SAP: nota não pertence ao carregamento" });
      registra(ok ? "rpa_concluido" : "rpa_erro", `#${exec.id}`);
      return;
    }
    const prox = comandos.filter((c) => c.status === "pendente").sort((a, b) => a.id - b.id)[0];
    if (prox) Object.assign(prox, { status: "executando", iniciado_em: agoraIso() });
  }, 3000);

  // faixa de aviso e dica de login
  document.addEventListener("DOMContentLoaded", () => {
    const faixa = document.createElement("div");
    faixa.className = "demo-faixa";
    faixa.textContent = "Demonstração · dados fictícios · robô simulado";
    document.body.append(faixa);
    const dica = document.createElement("p");
    dica.className = "demo-dica";
    dica.innerHTML = "Entre como <b>adm</b>, <b>membro</b> ou <b>visualizador</b> · senha <b>demo</b>";
    document.querySelector("#form-login .rodape-login")?.before(dica);
  });
})();
