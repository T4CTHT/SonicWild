const math = require('mathjs');

function emitTracks(tracks) {
  return tracks.map(track => {
    const pos = track.kalman.x.subset(math.index([0, 1, 2]));
    const vel = track.kalman.x.subset(math.index([3, 4, 5]));

    return {
      trackId: track.id,
      position: {
        x: pos.get([0]),
        y: pos.get([1]),
        z: pos.get([2])
      },
      velocity: {
        vx: vel.get([0]),
        vy: vel.get([1]),
        vz: vel.get([2])
      },
      state: track.state,
      timestamp: Date.now()
    };
  });
}

module.exports = { emitTracks };
