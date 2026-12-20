/* LETHE — relatório HTML autónomo (mesma estrutura do src/lethe/report.py:
   nunca mostra valores originais, só nomes de colunas e métricas agregadas). */
(function (global) {
  'use strict';

  function escaparHtml(valor) {
    return String(valor == null ? '' : valor)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function tabelaSugestoes(sugestoes, headers) {
    const linhas = headers
      .map((col) => {
        const s = sugestoes[col];
        if (!s) {
          return `<tr><td>${escaparHtml(col)}</td><td>—</td><td>—</td><td>—</td></tr>`;
        }
        const pct = Math.round(s.confianca * 100);
        return `<tr><td>${escaparHtml(col)}</td><td>${escaparHtml(s.tipo)}</td><td>${pct}%</td><td>${s.amostraValida}/${s.amostraTotal}</td></tr>`;
      })
      .join('\n');
    return `<table><thead><tr><th>Coluna</th><th>Tipo sugerido</th><th>Confiança</th><th>Amostra válida</th></tr></thead><tbody>${linhas}</tbody></table>`;
  }

  const AVISO_ENQUADRAMENTO = `
    <p><strong>Pseudonimizar não é anonimizar.</strong> Com os identificadores trocados por
    pseudónimos, os dados continuam, em princípio, a ser dados pessoais para efeitos do RGPD.</p>
    <p><strong>k-anonimato e l-diversity medem risco, não o provam resolvido.</strong> Servem
    para comparar e decidir, não como certificado de anonimização. Nada aqui substitui
    aconselhamento jurídico.</p>
  `;

  function gerarRelatorioHtml(opcoes) {
    const { nomeFicheiro, headers, sugestoes, risco } = opcoes;
    const dataGeracao = new Date().toISOString();
    const seccaoSugestoes = sugestoes
      ? `<h2>Deteção de dados pessoais</h2>\n${tabelaSugestoes(sugestoes, headers)}`
      : '';
    const seccaoRisco = risco
      ? `<h2>Risco de reidentificação</h2>\n<pre>${escaparHtml(global.LetheRisk.resumoRisco(risco))}</pre>`
      : '';
    return `<!DOCTYPE html>
<html lang="pt-PT">
<head>
<meta charset="utf-8">
<title>Relatório LETHE — ${escaparHtml(nomeFicheiro)}</title>
<style>
  body{font-family:system-ui,-apple-system,sans-serif;max-width:800px;margin:2rem auto;padding:0 1rem;color:#1a1a1a;line-height:1.55}
  h1{font-size:1.5rem;margin-bottom:.2rem}
  h2{font-size:1.1rem;margin-top:2.2rem;border-bottom:1px solid #ddd;padding-bottom:.35rem}
  table{border-collapse:collapse;width:100%;margin-top:.6rem}
  th,td{border:1px solid #ddd;padding:.45rem .7rem;text-align:left;font-size:.92rem}
  th{background:#f5f5f5}
  .aviso{background:#fff8e1;border:1px solid #ffe082;padding:.9rem 1.1rem;border-radius:8px;font-size:.92rem}
  .aviso p{margin:.4rem 0}
  footer{margin-top:3rem;font-size:.8rem;color:#777}
  pre{white-space:pre-wrap;font-family:inherit;background:#f5f5f5;padding:.9rem 1.1rem;border-radius:8px;font-size:.92rem}
</style>
</head>
<body>
<h1>Relatório LETHE</h1>
<p>Ficheiro: <strong>${escaparHtml(nomeFicheiro)}</strong></p>
<div class="aviso">${AVISO_ENQUADRAMENTO}</div>
${seccaoSugestoes}
${seccaoRisco}
<footer>Gerado em ${escaparHtml(dataGeracao)} (UTC), inteiramente no browser. Nenhum valor original consta deste relatório — só nomes de colunas e métricas agregadas.</footer>
</body>
</html>`;
  }

  global.LetheReport = { gerarRelatorioHtml, escaparHtml };
})(typeof window !== 'undefined' ? window : globalThis);
