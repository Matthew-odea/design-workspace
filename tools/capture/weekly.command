#!/bin/zsh
# launchd opens this in iTerm every Monday morning (see weekly.mjs). Runs by hand too: ./weekly.command
# The window only follows the log.
source ~/.nvm/nvm.sh
export PATH="/opt/homebrew/bin:$PATH"
cd "${0:A:h}" || exit 1
tail -n 0 -f out/weekly.log &
follow=$!
# Its own session, so closing the window (which ends this one) doesn't end the run.
nohup perl -MPOSIX -e 'POSIX::setsid(); exec @ARGV' node weekly.mjs "$@" >> out/weekly.log 2>&1 &!
run=$!
while kill -0 $run 2>/dev/null; do sleep 5; done
kill $follow
