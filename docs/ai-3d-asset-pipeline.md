# AI-assisted 3D asset pipeline

This pipeline turns reference images into candidate meshes, but it deliberately
keeps an artist/technical-art review between generation and the game. A
single-image generator has to invent hidden surfaces, topology, scale, and
mechanical construction; its first output is not automatically game-ready.

## Recommended production path

```text
clean reference image(s)
  -> AI shape + PBR texture generation
  -> Blender inspection and reconstruction
  -> retopology / UV and texture baking
  -> asset-specific rig or rigid hierarchy
  -> animation clips or code-driven motion
  -> GLB export
  -> glTF optimization and validation
  -> Three.js asset contract test
```

The default automated provider is Meshy because its API currently supports
image-to-3D, remeshing, PBR maps, an A-pose option, GLB output, and a separate
humanoid rigging API. Keep the raw result and task metadata so the asset can be
reproduced or regenerated later.

### Generate a candidate GLB

Use a clean PNG/JPEG/WebP with one object, an uncluttered background, no cropped
parts, and as little perspective distortion as possible. For a character, use a
front three-quarter A-pose with separated arms and legs. Multiple consistent
views are preferable whenever the provider supports them.

```bash
export MESHY_API_KEY=...

# Static prop or hard-surface starting point
npm run asset:generate -- reference.png work/raw/model.glb \
  --kind prop --polycount 30000

# Humanoid starting point prepared for auto-rigging
npm run asset:generate -- character.png work/raw/character.glb \
  --kind humanoid --polycount 30000
```

The command uploads the image, polls the asynchronous task, downloads the GLB,
and writes a `.task.json` provenance record. API use consumes provider credits.

## Blender acceptance pass

Never smooth/remesh everything blindly. `Shade Smooth` changes normals, not
topology; Voxel Remesh creates a clean continuous surface but destroys useful
hard edges and deformation loops; QuadriFlow can provide a starting quad mesh
but is not guaranteed animation topology.

For every imported result:

1. Confirm the silhouette from front, side, back, and gameplay camera distance.
2. Delete internal shells, floating fragments, and fused geometry.
3. Set real scale in meters, place the origin, apply transforms, and establish
   `+Y` up with the asset facing `+Z`.
4. Rebuild important hard-surface parts as separate objects. Use generated
   geometry as concept/sculpt reference, not unquestioned final topology.
5. Retopologize deforming characters with loops around shoulders, elbows,
   hips, knees, face, and hands. Test extreme poses before accepting weights.
6. Create a clean UV set. Bake base color, normal, roughness, metallic, and AO
   from the raw/high-resolution asset to the game mesh.
7. Inspect texture seams and invented back-side detail. Paint corrections.
8. Create lower LODs and a simple collision mesh where the asset warrants them.

## Three different rig paths

### Humanoid rescue targets

1. Generate in A-pose.
2. Finish deformation-ready retopology and UVs first.
3. Auto-rig with Meshy, Mixamo, or a fitted Blender Rigify meta-rig.
4. Correct bone placement and weight painting in Blender.
5. Retarget or author `Idle`, `Signal`, `HarnessAttach`, `Lifted`, and
   `Delivered` clips.
6. Export only deform bones and named clips in a single GLB.

Auto-rigging is a starting point, not a QA gate. It is most reliable for a
single connected, neutral-pose biped with clear limbs and no large accessories.

### Drone

Do not humanoid-auto-rig the drone. Reconstruct it as rigid components with
correct pivots and this minimum hierarchy:

```text
DroneRoot
  Body
  Rotor_FL
  Rotor_FR
  Rotor_RL
  Rotor_RR
  CameraGimbal
  Winch
  HookSocket
  CargoSocket
```

Rotors, gimbal, winch, rope, and hook should remain code-driven. The AI output
is useful for silhouette and surface reference, but a single distant frame such
as `IMG_3433.PNG` does not contain enough information to reconstruct a credible
drone. Acquire close front/side/top references or generate a consistent concept
turnaround first.

### Animals, buildings, and props

- Quadrupeds need a quadruped rig and manual weighting; biped auto-riggers do
  not apply. Rigify includes cat, wolf, horse, and basic quadruped meta-rigs.
- Buildings and debris normally need no bones. Use rigid pieces only when an
  object must break, open, rotate, or collapse.

## Runtime export contract

Export Blender assets as binary glTF (`.glb`) with:

- applied transforms and meter scale;
- PBR metal/rough materials using image textures;
- animation clips named exactly as required by code;
- at most four bone influences per vertex;
- no authoring camera, lights, control widgets, or high-resolution source mesh;
- stable node names for gameplay sockets and moving parts.

Then optimize a reviewed export, never the editable source:

```bash
npm run asset:optimize -- work/export/character.glb \
  public/assets/models/character.glb
```

Optimization can deduplicate data, prune unused content, simplify meshes, and
apply mesh/texture compression. Inspect the optimized GLB in the game because
compression, texture conversion, and animation-key reduction can introduce
visible regressions. The repository command deliberately disables flattening,
mesh joining, and automatic instancing so named gameplay nodes and moving-part
hierarchies survive optimization.

## Provider choices

| Path | Best use | Limitation |
| --- | --- | --- |
| Meshy API | Reproducible cloud pipeline and humanoid handoff | Paid credits; biped rigging only |
| Tripo API | Alternative end-to-end generation, retopology, rig, retarget chain | Provider-specific evolving API and credits |
| Hunyuan3D | Open-source/self-hosted mesh and texture generation; official Blender add-on | Serious local GPU setup; cleanup still required |
| TRELLIS | Research/self-hosted image-conditioned 3D generation | CUDA-oriented and does not solve production rigging |
| Manual Blender modeling | Hero drone and deformation-critical assets | More artist time, but highest control and reliability |

For this game, use AI generation heavily for concept exploration and background
props, selectively for humanoid starting meshes, and conservatively for the hero
drone. The drone's identifiable mechanical design and functional pivots deserve
manual reconstruction from a turnaround or dimensioned references.
