#!/bin/bash
# run a test and hide the network chatter
timeout ${T:-300} node "$@" 2>&1 | grep -v -E 'agent-proxy|If.a.host|Allowed|Use.the|accounts.google|Installed|While.this|If.you'
