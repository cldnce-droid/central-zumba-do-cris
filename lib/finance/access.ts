type Row = Record<string, string | number | boolean | null>;
const str = (v: unknown) => String(v ?? "").trim();
const first = (v: unknown) => str(v).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/\s+/)[0];
function phone(v: unknown) {
  let n = str(v).replace(/\D/g, "");
  if (n.startsWith("55") && n.length >= 12) n = n.slice(2);
  if (n.length === 10 && /^[1-9]\d[6-9]/.test(n)) n = n.slice(0, 2) + "9" + n.slice(2);
  return /^[1-9]\d9\d{8}$/.test(n) ? n : "";
}

// Reads only Cadastro!A:B, E and I. Never transfer finance data to the client.
export function reconcile(students: Row[], finance: string[][]) {
  const [head, ...list] = finance;
  if (!head || head.join("|") !== "ID|Nome|WhatsApp|Acesso PWA") throw Error("schema");
  const changes: {id: string; key: string; from: string; to: string}[] = [];
  let review = 0;
  const rows = students.map(student => {
    const id = str(student.id);
    const key = phone(student.whatsapp);
    const matches = list.filter(r => key && phone(r[2]) === key);
    const r = matches[0];
    const from = str(student.statusCadastro ?? student.status).toLowerCase();
    if (!key || !id || matches.length !== 1 || !str(r[0]) ||
        !first(student.nome) || first(student.nome) !== first(r[1]) ||
        list.filter(other => str(other[0]) === str(r[0])).length !== 1 ||
        students.filter(other => str(other.id) === id || phone(other.whatsapp) === key).length !== 1) {
      review++;
      return student;
    }
    const to = str(r[3]);
    if (!to || from === to) return student;
    if (!["ativo","inativo"].includes(from) || !["ativo","inativo"].includes(to)) {
      review++;
      return student;
    }
    changes.push({id, key, from, to});
    return {...student, statusCadastro: to, status: to};
  });
  return {rows, changes, review};
}
