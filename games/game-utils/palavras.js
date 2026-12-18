// Dados do sorteio de palavras.
// Padrão: palavras/temas.csv lista os arquivos; cada arquivo tem "palavra,nivel,tipo".
// Lista personalizada: um único CSV "tema,palavra,nivel,tipo" guardado no navegador (localStorage).
const CHAVE = 'palavras-csv';
const ordemAlfabetica = (a, b) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' });

// Lê CSV (vírgula ou ponto e vírgula, campos entre aspas) → lista de objetos pelo cabeçalho.
function lerCSV(texto) {
  texto = texto.replace(/^\uFEFF/, '');
  const sep = (texto.split('\n')[0].match(/;/g) || []).length > (texto.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
  const linhas = [];
  let campo = '', linha = [], aspas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (aspas) {
      if (c === '"' && texto[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') aspas = false;
      else campo += c;
    } else if (c === '"') aspas = true;
    else if (c === sep) { linha.push(campo); campo = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && texto[i + 1] === '\n') i++;
      linha.push(campo); linhas.push(linha); linha = []; campo = '';
    } else campo += c;
  }
  if (campo || linha.length) { linha.push(campo); linhas.push(linha); }
  const cab = (linhas.shift() || []).map(h => h.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''));
  return linhas.filter(l => l.some(c => c.trim()))
    .map(l => Object.fromEntries(cab.map((h, i) => [h, (l[i] || '').trim()])));
}

function escreverCSV(palavras) {
  const q = v => /[",;\n]/.test(v) ? `"${String(v).replace(/"/g, '""')}"` : v;
  return 'tema,palavra,nivel,tipo\n' +
    palavras.map(p => [p.tema, p.palavra, p.nivel, p.tipo].map(q).join(',')).join('\n') + '\n';
}

// Valida linhas lidas; temaPadrao é usado quando o CSV não tem a coluna "tema".
function validar(linhas, temaPadrao = '') {
  const palavras = [], erros = [];
  linhas.forEach((l, i) => {
    const p = { tema: l.tema || temaPadrao, palavra: l.palavra, nivel: +l.nivel, tipo: l.tipo || '' };
    if (!p.palavra) erros.push(`Linha ${i + 2}: falta a palavra`);
    else if (!p.tema) erros.push(`Linha ${i + 2}: falta o tema`);
    else if (!(p.nivel >= 1 && p.nivel <= 5 && Number.isInteger(p.nivel))) erros.push(`Linha ${i + 2}: nível deve ser de 1 a 5 (${l.nivel || 'vazio'})`);
    else palavras.push(p);
  });
  return { palavras, erros };
}

async function carregarPadrao() {
  const baixar = async f => { const r = await fetch('palavras/' + f); if (!r.ok) throw new Error(f); return r.text(); };
  const temas = lerCSV(await baixar('temas.csv'));
  const textos = await Promise.all(temas.map(t => baixar(t.arquivo)));
  return temas.flatMap((t, i) => validar(lerCSV(textos[i]), t.tema).palavras);
}

const listaPersonalizada = () => localStorage.getItem(CHAVE);

async function carregarPalavras() {
  const salvo = listaPersonalizada();
  return salvo ? validar(lerCSV(salvo)).palavras : carregarPadrao();
}

function baixarArquivo(nome, texto) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\uFEFF' + texto], { type: 'text/csv;charset=utf-8' }));
  a.download = nome; a.click(); URL.revokeObjectURL(a.href);
}
