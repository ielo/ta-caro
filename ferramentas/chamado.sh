#!/bin/sh
# Acha o chamado do Jira (TC-numero) nos commits que acabaram de entrar. Sem chamado, responde "nenhum".
set -eu
# O clone pertence a outro usuario, e sem isso o git se recusa a ler o repositorio.
export GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=safe.directory GIT_CONFIG_VALUE_0='*'
# Num merge, HEAD^1 e a main de antes: olha so o que o PR trouxe.
if git rev-parse -q --verify HEAD^1 >/dev/null; then faixa=HEAD^1..HEAD; else faixa="-1 HEAD"; fi
# shellcheck disable=SC2086
mensagens=$(git log --format=%B $faixa)
chamado=$(printf '%s\n' "$mensagens" | grep -oE '\bTC-[1-9][0-9]*\b' | head -1 || true)
echo "${chamado:-nenhum}"
