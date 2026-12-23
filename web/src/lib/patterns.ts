// 0 rarely, 1 sometimes, 2 often, 3 not applicable. Missing items are never imputed.
// sizes holds the number of items in each area, in question order. Any number is fine.
export function summarizePatterns(answers: readonly number[], sizes: readonly number[]) {
  if (!answers.length || answers.length !== sizes.reduce((a,b)=>a+b,0) || Array.from(answers).some(v => !Number.isInteger(v) || v < 0 || v > 3)) return null;
  if (answers.every(v => v === 3)) return null;
  return sizes.map((size,i) => {
    const start = sizes.slice(0,i).reduce((a,b)=>a+b,0);
    const responses = answers.slice(start,start+size);
    const valid = responses.filter(v => v !== 3);
    return { start, responses, applicable: valid.length, often: valid.filter(v => v === 2).length };
  });
}

// Which areas came up most and least, by average frequency of applicable items.
// Ties stay together. Nothing is singled out when all areas are equal or only one applies.
export function highlightPatterns(answers: readonly number[], sizes: readonly number[]) {
  const rows = (summarizePatterns(answers,sizes) ?? []).map((r,i)=>{
    const valid = r.responses.filter(v=>v!==3);
    return { i, mean: valid.length ? valid.reduce((a,b)=>a+b,0)/valid.length : -1 };
  }).filter(r=>r.mean>=0);
  const means = rows.map(r=>r.mean), high = Math.max(...means), low = Math.min(...means);
  if (high===low || !rows.length) return { most: [], least: [], even: rows.length>1 };
  return { most: rows.filter(r=>r.mean===high).map(r=>r.i), least: rows.filter(r=>r.mean===low).map(r=>r.i), even: false };
}

export function practiceOptions(answers: readonly number[], sizes: readonly number[]) {
  const keep: number[] = [], explore: number[] = [];
  if (summarizePatterns(answers,sizes)) {
    answers.forEach((v,i)=>{
      if (v===2) keep.push(i);
      if (v===0 || v===1) explore.push(i);
    });
  }
  return [keep,explore];
}
