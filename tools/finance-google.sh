#!/usr/bin/env bash
set -euo pipefail
# Execute no Google Cloud Shell. Sem chaves locais ou faturamento vinculado.
acct=$(gcloud config get-value account 2>/dev/null)
if [[ -z "$acct" || "$acct" == "(unset)" ]]; then echo 'Entre na sua conta Google.'; exit 1; fi
state="$HOME/.zdc-reader-project"
if [[ -s "$state" ]]; then
  project=$(cat "$state")
  [[ "$project" =~ ^zdc-leitura-[a-f0-9]{12}$ ]] || exit 1
else
  project="zdc-leitura-$(openssl rand -hex 6)"
fi
echo "Conta: $acct. Projeto exclusivo: $project."
echo 'Será criada uma identidade sem chave para o PWA de produção. A planilha ainda precisa ser compartilhada como leitora.'
read -r -p 'Para continuar, digite SIM: ' answer
[[ "$answer" == SIM ]] || exit 1
if [[ ! -s "$state" ]]; then
  gcloud projects create "$project" --name="Leitura Zumba do Cris" --quiet
  printf '%s\n' "$project" > "$state"
fi
number=$(gcloud projects describe "$project" --format='value(projectNumber)')
[[ "$number" =~ ^[0-9]+$ ]] || exit 1
gcloud services enable iam.googleapis.com iamcredentials.googleapis.com sts.googleapis.com sheets.googleapis.com --project="$project"
pool=zdc-vercel
reader="zdc-reader@$project.iam.gserviceaccount.com"
team=cldnce-droids-projects
subject="owner:$team:project:central-zumba-do-cris:environment:production"
common=(--location=global --project="$project")
gcloud iam service-accounts describe "$reader" --project="$project" >/dev/null 2>&1 ||
  gcloud iam service-accounts create zdc-reader --display-name="Leitura de acesso da Zumba" --project="$project"
gcloud iam workload-identity-pools describe "$pool" "${common[@]}" >/dev/null 2>&1 ||
  gcloud iam workload-identity-pools create "$pool" "${common[@]}"
provider=(--workload-identity-pool="$pool" "${common[@]}")
gcloud iam workload-identity-pools providers describe production "${provider[@]}" >/dev/null 2>&1 ||
  gcloud iam workload-identity-pools providers create-oidc production "${provider[@]}" \
    --issuer-uri="https://oidc.vercel.com/$team" --attribute-mapping="google.subject=assertion.sub" \
    --attribute-condition="assertion.sub=='$subject' && assertion.project_id=='prj_pwKfRnPkPGcgOW17Ye3qAjkcNN4l' && assertion.owner_id=='team_Cn2cwzCgi0I5XKdhdEPqBtNc'"
gcloud iam service-accounts add-iam-policy-binding "$reader" --project="$project" \
  --role=roles/iam.workloadIdentityUser \
  --member="principal://iam.googleapis.com/projects/$number/locations/global/workloadIdentityPools/$pool/subject/$subject" >/dev/null
echo 'Envie apenas as duas linhas seguintes ao Cris ou ao assistente:'
echo "FINANCE_PROJECT_ID=$project"
echo "FINANCE_PROJECT_NUMBER=$number"
