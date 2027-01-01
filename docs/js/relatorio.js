/* LETHE — relatório para o encarregado de proteção de dados.
   Um HTML autónomo, pronto a imprimir ou guardar como PDF. Só recebe nomes de colunas
   e contagens: não tem por onde deixar passar um valor do ficheiro. */
(function (global) {
  'use strict';

  const VERSAO = '0.4.0';

  const escapar = (v) => String(v ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  const linha = (celulas) => `<tr>${celulas.map((c, i) => (i ? `<td>${escapar(c)}</td>` : `<th scope="row">${escapar(c)}</th>`)).join('')}</tr>`;
  const tabela = (cab, linhas) => `<table>${cab ? `<thead><tr>${cab.map((c) => `<th scope="col">${escapar(c)}</th>`).join('')}</tr></thead>` : ''}<tbody>${linhas.map(linha).join('')}</tbody></table>`;

  function gerar(d, t) {
    const h2 = (chave) => `<h2>${escapar(t(chave))}</h2>`;
    return `<!DOCTYPE html>
<html lang="${escapar(t('lang'))}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapar(t('rel_titulo'))}: ${escapar(d.nome)}</title>
<style>
body{font:11.5pt/1.5 "Atkinson Hyperlegible Next",Verdana,sans-serif;color:#14264a;max-width:48rem;margin:2.5rem auto;padding:0 1.25rem}
h1{font-size:1.9rem;line-height:1.1;margin:0 0 1.5rem}h2{font-size:1.15rem;margin:2rem 0 .5rem}
table{width:100%;border-collapse:collapse}th,td{text-align:left;vertical-align:top;padding:.45rem .6rem .45rem 0;border-bottom:1px solid #b3c3da;overflow-wrap:anywhere}
td,thead th{min-width:4.8rem}tbody th{font-weight:600;min-width:8rem}thead th{font-weight:400;color:#465778;font-size:.9em}
.decisao{border:2px solid #14264a;padding:1rem 1.25rem 3rem;margin-top:.75rem}.decisao p{margin:0 0 3rem}
@media print{body{margin:0;max-width:none}h2{break-after:avoid}tr,.decisao{break-inside:avoid}}
</style>
</head>
<body>
<h1>${escapar(t('rel_titulo'))}</h1>
${tabela(null, [
    [t('rel_ficheiro'), d.nome], [t('rel_sha'), d.sha], ...d.factos, [t('rel_registos'), d.registos],
    [t('rel_lista'), d.lista ? d.lista.nome : t('rel_nenhuma')], ...(d.lista ? [[t('rel_sha'), d.lista.sha]] : []),
    [t('rel_data'), d.data], [t('rel_versao'), VERSAO], [t('rel_metodo'), t('fonte')],
    [t('rel_pessoa'), d.pessoa], [t('rel_regra'), t('rel_regra_texto')],
  ])}
${h2('p_titulo')}
<p>${escapar(d.versao)}</p>
<p><strong>${escapar(d.resumo)}</strong></p>
<p>${escapar(t('p_nota'))}</p>
${tabela(null, d.contas)}
${h2('rel_colunas')}
${tabela([t('c_coluna'), t('c_papel'), t('rel_origem'), t('rel_nivel')], d.colunas)}
${h2('rel_resultados')}
${tabela(['', t('antes'), t('depois'), t('resultado'), t('rel_criterio')], d.resultados)}
${h2('p_encontrado')}
${d.encontrado.length ? tabela([t('p_ataque'), t('p_encontrado')], d.encontrado) : `<p>${escapar(t('rel_nada_encontrado'))}</p>`}
${h2('p_fazer')}
${tabela([t('p_ataque'), t('p_fazer')], d.acoes)}
${h2('tabela_utilidade')}
${tabela(['', t('antes'), t('depois')], d.utilidade)}
${tabela(null, [[t('rel_minimo'), d.minimo], [t('tirar_unicos'), d.unicos], [t('tirar_ilegiveis'), d.ilegiveis], [t('rel_fora'), d.fora], [t('rel_texto'), d.texto]])}
${h2('qual_titulo')}
<p>${escapar(t('qual_entrada'))}</p>
${d.qualidade.length ? tabela([t('c_coluna'), t('qual_problema'), t('p_registos')], d.qualidade) : `<p>${escapar(t('qual_resumo')(0, 0))}</p>`}
${h2('rel_leitura')}
<ul>${t('rel_leituras').map((x) => `<li>${escapar(x)}</li>`).join('')}</ul>
${h2('rel_decisao')}
<div class="decisao"><p>${escapar(t('rel_nome'))}:</p><p>${escapar(t('rel_assinatura'))}:</p></div>
</body>
</html>
`;
  }

  global.LetheRelatorio = { gerar, VERSAO };
})(window);
