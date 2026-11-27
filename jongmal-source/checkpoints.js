function makeCheckpoint(game,version,entryId) {
  const {checkpoint,...state}=game;
  return {state:structuredClone(state),version,entryId};
}
function resumeCheckpoint(checkpoint,version) {
  return {...structuredClone(checkpoint.state),checkpoint:{...checkpoint,version}};
}
module.exports={makeCheckpoint,resumeCheckpoint};
