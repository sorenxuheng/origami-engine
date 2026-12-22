# Origami Engine

**Build a paper sculpture from a triangle mesh.** Explore the folds, locate matching seams and print a full-size A4 kit. Runs locally in a browser.

[Open the studio](https://sorenxuheng.github.io/origami-engine/) · [Print the fox](Fox-180mm.pdf) · [Agent Skill](skills/origami-engine/SKILL.md)

[![An orange faceted fox in Origami Engine](preview.png)](https://sorenxuheng.github.io/origami-engine/)

## 先做一只机械灵狐

默认模型是一只棱角分明的狐狸头像。成品最大尺寸 180 毫米，38 个三角面，22 条接缝，分成 3 张 A4。也可以选择六棱晶石、八面体或导入自己的 OBJ。模型在浏览器本地处理。

1. 拖动模型旋转视角，拖动底部滑块观察面片如何绕折痕转动。
2. 切到展开图，选择接缝编号。蓝线标出接缝，下拉菜单显示两边所在的页码。蓝线不会印在图纸上。
3. 用 160–200 g/m² 卡纸单面打印，选择 A4 原始尺寸、无页边距，关闭页眉页脚。先量一下页脚的 20 毫米标尺。
4. 沿实线剪下，保留灰色粘贴边。彩面朝上，长虚线折成山峰，点线折成谷底。把同号边配对，灰边粘在内侧。建议从耳朵和口鼻开始，最后封背。
5. 想保留干净的表面，可以关闭打印编号，用屏幕上的接缝查找功能辅助拼装。自定义模型若缺少粘贴边，请用额外纸条从内侧连接。

## Run the studio or use the agent

Open index.html locally with the repository files together. There is no build step. For the agent, copy the skills/origami-engine folder into ~/.codex/skills and start a new session. The CLI requires Node.js 18 or later.

> $origami-engine 把这个 OBJ 做成三张 A4 以内的纸模型。试几种尺寸，保留能排下的最大测试尺寸，并列出需要单独用纸条连接的边。

~~~sh
node skills/origami-engine/scripts/kit.js fox 180 fox-kit
node skills/origami-engine/scripts/kit.js model.obj 150 custom-kit
node --test geometry.test.js
~~~

Choose a new destination folder. Each kit includes one SVG per page and a JSON seam manifest. Print single-sided A4 at actual size and check the 20 mm ruler. Cut solid lines and keep grey tabs. With the artwork up, fold long dashes into ridges and dots into valleys. Match numbered edges and glue tabs on the inside.

## Geometry

- **Topology** — propagate face orientation through shared edges and use signed volume to identify the exterior.
- **Unfolding** — grow a forest of hinged triangles. Reject placements that exceed the sheet or overlap another face using separating axes. For small meshes compare up to 24 deterministic candidates.
- **Joining** — try both sides of each cut at several tab depths and taper angles. Check flat clearance and containment on the receiving face. A missing tab is reported for a separate paper strip.
- **Packing** — place larger islands first using rectangular free space and quarter turns. The layout is heuristic.
- **Motion** — interpolate each root's rigid transform, then propagate rotations by signed dihedral angle. A software depth buffer handles visible surfaces. The animation illustrates hinge geometry. Intermediate pieces can pass through each other.

## Scope and verification

Use a single watertight, non-self-intersecting, triangulated OBJ with shared position indices, 4–240 faces and broad facets. The browser accepts up to 2 MB. OBJ materials and textures are ignored. Self-intersection, paper thickness, glue accessibility and physical fold order are not validated. This is cut-and-glue papercraft.

Tests cover the three presets at 13 sizes each, page bounds, polygon overlaps, flap containment, seam pairing, rigid edge lengths and reconstruction, plus OBJ handling. The default PDF was rendered and reviewed digitally. Physical assembly remains untested.
