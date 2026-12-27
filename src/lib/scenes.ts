export const scenes = ["polar", "luna", "dune"] as const;
export type Scene = (typeof scenes)[number];

export function readScene(value?: string): Scene {
  return value === "luna" || value === "dune" ? value : "polar";
}

export function sceneImage(scene: Scene, wide: boolean, mobile = false) {
  return "/scenes/" + scene + (wide ? "" : "-v") + (mobile ? "-sm" : "") + ".webp";
}
