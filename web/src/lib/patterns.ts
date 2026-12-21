// 0 rarely, 1 sometimes, 2 often, 3 not applicable. Missing items are never imputed.
export function summarizePatterns(answers: readonly number[]) {
  if (answers.length !== 9 || Array.from(answers).some(v => !Number.isInteger(v) || v < 0 || v > 3)) return null;
  if (answers.every(v => v === 3)) return null;
  return [0,3,6].map(start => {
    const responses = answers.slice(start,start+3);
    const valid = responses.filter(v => v !== 3);
    return { responses, applicable: valid.length, often: valid.filter(v => v === 2).length };
  });
}

export function practiceOptions(answers: readonly number[]) {
  const keep: number[] = [], explore: number[] = [];
  if (summarizePatterns(answers)) {
    answers.forEach((v,i)=>{
      if (v===2) keep.push(i);
      if (v===0 || v===1) explore.push(i);
    });
  }
  return [keep,explore];
}
