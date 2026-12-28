import { getVercelOidcToken } from "@vercel/oidc";

export const mode = process.env.VERCEL_ENV === "production" ? process.env.FINANCE_SYNC_MODE : undefined;
export const enabled = mode === "live";
let cache: {until: number; token: string} | undefined;
let pending: Promise<string> | undefined;

async function exchange() {
  const number = process.env.FINANCE_PROJECT_NUMBER;
  const project = process.env.FINANCE_PROJECT_ID;
  if (!number || !/^\d+$/.test(number) || !project || !/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(project)) throw Error("config");
  const audience = "//iam.googleapis.com/projects/" + number + "/locations/global/workloadIdentityPools/zdc-vercel/providers/production";
  const jwt = await getVercelOidcToken({ audience: "https:" + audience });
  const sts = await fetch("https://sts.googleapis.com/v1/token", {
    method: "POST", cache:"no-store", signal:AbortSignal.timeout(5000),
    headers: {"Content-Type":"application/json"},
    body: JSON.stringify({
      audience, grantType:"urn:ietf:params:oauth:grant-type:token-exchange",
      requestedTokenType:"urn:ietf:params:oauth:token-type:access_token",
      subjectTokenType:"urn:ietf:params:oauth:token-type:jwt",subjectToken:jwt,
      scope:"https://www.googleapis.com/auth/cloud-platform"
    })
  });
  if (!sts.ok) throw Error("identity");
  const {access_token} = await sts.json();
  if (!access_token) throw Error("identity");
  const account = "zdc-reader@" + project + ".iam.gserviceaccount.com";
  const iam = await fetch("https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/" + account + ":generateAccessToken", {
    method:"POST", cache:"no-store", signal:AbortSignal.timeout(5000),
    headers:{Authorization:"Bearer " + access_token,"Content-Type":"application/json"},
    body:JSON.stringify({scope:["https://www.googleapis.com/auth/spreadsheets.readonly"],lifetime:"900s"})
  });
  if (!iam.ok) throw Error("reader");
  const {accessToken} = await iam.json();
  if (!accessToken) throw Error("reader");
  cache = {token:accessToken, until:Date.now()+720000};
  return String(accessToken);
}

export async function financeRows(): Promise<string[][]> {
  const sheet = process.env.FINANCE_SHEET_ID;
  if (!sheet || !/^[\w-]+$/.test(sheet)) throw Error("config");
  const token = cache && cache.until > Date.now() ? cache.token :
    await (pending ??= exchange().finally(()=>{pending=undefined;}));
  const query = new URLSearchParams();
  for (const col of ["A:B","E:E","I:I"]) query.append("ranges","Cadastro!" + col);
  const res = await fetch("https://sheets.googleapis.com/v4/spreadsheets/" + sheet + "/values:batchGet?" + query, {
    cache:"no-store", signal:AbortSignal.timeout(5000),headers:{Authorization:"Bearer " + token}
  });
  if (!res.ok) throw Error("sheet");
  const {valueRanges} = await res.json() as {valueRanges:{values?:string[][]}[]};
  if (valueRanges.length !== 3 || !valueRanges.every(r=>r.values?.length)) throw Error("schema");
  const [people, phones, decisions] = valueRanges;
  return people.values!.map((r,i)=>[r[0],r[1],phones.values?.[i]?.[0] ?? "",decisions.values?.[i]?.[0] ?? ""]);
}
