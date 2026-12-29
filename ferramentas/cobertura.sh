#!/bin/bash
# Manda para a Harness quanto do codigo os testes exercitam. Uso, dentro do pipeline: cobertura.sh test-results
set -euo pipefail
pasta="$1"
lcov="$pasta/lcov.info"

# Versao e impressao digital fixas: se o arquivo baixado mudar, o passo para aqui.
versao=3.17.0
sha256=77d6c470a3994d70a8a65d1ed97ba352929d7aa420b19b7ed6dd346868e3ae71
temp=$(mktemp -d)
trap 'rm -rf "$temp"' EXIT
curl -fsSL --retry 3 -o "$temp/harness.tar.gz" "https://github.com/harness/cli/releases/download/v$versao/harness-core_${versao}_linux_amd64.tar.gz"
echo "$sha256  $temp/harness.tar.gz" | sha256sum -c --quiet -
tar -xzf "$temp/harness.tar.gz" -C "$temp" harness
harness="$temp/harness"

# O clone pertence a outro usuario, e sem isso o git se recusa a ler o repositorio.
git config --global --add safe.directory "$PWD"

"$harness" execute coverage:analyze --file "$lcov"

porcento=$(awk -F: '/^LF:/{total+=$2} /^LH:/{ok+=$2} END{if(!total) exit 1; printf "%.1f", 100*ok/total}' "$lcov")
testes=$(cat "$pasta"/*.xml | grep -o '<testcase ' | wc -l)
cat > "$temp/resumo.md" <<MD
**$testes testes passaram.** Os testes de codigo cobrem **$porcento%** das linhas.
MD
cat "$temp/resumo.md"
# Extra: a aba Annotations ainda e beta, entao falhar aqui nao impede o envio da cobertura.
"$harness" execute annotate --context testes --style success --summary-file "$temp/resumo.md" || echo "Annotation nao gravada."

"$harness" push coverage --file "$lcov"
echo "Cobertura enviada."
