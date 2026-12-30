// Editable defaults. Local files are detected independently for every slot.
const ASSET_MANIFEST = {
  minimi: {
    local: "./assets/minimi.glb",
    kind: "weapon",
    target: 0.85,
    forward: "-Z",
  },
  attachments: { local: "./assets/attachments.glb", kind: "fittings" },
  soldier: {
    local: "./assets/soldier.glb",
    public: "https://threejs.org/examples/models/gltf/Soldier.glb",
    kind: "actor",
    target: 1.8,
    forward: "auto",
  },
  nikto: {
    local: "./assets/nikto.glb",
    public: "https://threejs.org/examples/models/gltf/Soldier.glb",
    kind: "actor",
    target: 1.8,
    forward: "auto",
  },
  velikan: {
    local: "./assets/velikan.glb",
    public: "https://threejs.org/examples/models/gltf/Soldier.glb",
    kind: "actor",
    target: 1.8,
    forward: "auto",
  },
  sak: {
    local: "./assets/sak.glb",
    public:
      "https://raw.githubusercontent.com/Touhid-HZ/shooter-asset-library/1009454e3be1490de7e25a14191a3f3248b06a6d/assets/weapons/q-guns50-assaultrifle-1.glb",
    kind: "weapon",
    target: 0.85,
    forward: "+X",
  },
  ar: {
    local: "./assets/ar.glb",
    public:
      "https://raw.githubusercontent.com/Touhid-HZ/shooter-asset-library/1009454e3be1490de7e25a14191a3f3248b06a6d/assets/weapons/q-guns50-assaultrifle-1.glb",
    kind: "weapon",
    target: 0.85,
    forward: "+X",
  },
  smg: {
    local: "./assets/smg.glb",
    public:
      "https://raw.githubusercontent.com/Touhid-HZ/shooter-asset-library/1009454e3be1490de7e25a14191a3f3248b06a6d/assets/weapons/q-guns50-submachinegun-2.glb",
    kind: "weapon",
    target: 0.64,
    forward: "+X",
  },
  sniper: {
    local: "./assets/sniper.glb",
    public:
      "https://raw.githubusercontent.com/Touhid-HZ/shooter-asset-library/1009454e3be1490de7e25a14191a3f3248b06a6d/assets/weapons/q-guns50-sniperrifle-2.glb",
    kind: "weapon",
    target: 0.85,
    forward: "+X",
  },
  lmg: {
    local: "./assets/lmg.glb",
    public:
      "https://raw.githubusercontent.com/Touhid-HZ/shooter-asset-library/1009454e3be1490de7e25a14191a3f3248b06a6d/assets/weapons/k-weapon-machinegun.glb",
    kind: "weapon",
    target: 0.85,
    forward: "+Z",
  },
  environment: {
    local: "./assets/environment.hdr",
    public:
      "https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/venice_sunset_1k.hdr",
    kind: "light",
  },
  crate: {
    local: "./assets/crate.glb",
    public:
      "https://raw.githubusercontent.com/Touhid-HZ/shooter-asset-library/1009454e3be1490de7e25a14191a3f3248b06a6d/assets/sci-fi/q-scifi-mod-prop-crate4.glb",
    kind: "prop",
    target: 1.2,
    forward: "-Z",
  },
  barrel: {
    local: "./assets/barrel.glb",
    public:
      "https://raw.githubusercontent.com/Touhid-HZ/shooter-asset-library/1009454e3be1490de7e25a14191a3f3248b06a6d/assets/sci-fi/q-scifi-mod-prop-barrel-large.glb",
    kind: "prop",
    target: 0.95,
    forward: "-Z",
  },
  vehicle: {
    local: "./assets/vehicle.glb",
    public:
      "https://raw.githubusercontent.com/Touhid-HZ/shooter-asset-library/1009454e3be1490de7e25a14191a3f3248b06a6d/assets/vehicles/q-cars-suv.glb",
    kind: "prop",
    target: 1.6,
    forward: "+Z",
  },
  barrier: {
    local: "./assets/barrier.glb",
    public:
      "https://raw.githubusercontent.com/Touhid-HZ/shooter-asset-library/1009454e3be1490de7e25a14191a3f3248b06a6d/assets/vehicles/k-racing-barrierwall.glb",
    kind: "prop",
    target: 0.84,
    forward: "-Z",
  },
};
