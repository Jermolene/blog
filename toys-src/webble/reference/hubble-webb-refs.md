# Reference images behind Webble's presets

Chosen from the ESA/Webb and ESA/Hubble "Top 100" lists. Image pages: `https://esawebb.org/images/<id>/` (Webb, "weic…/potm…") and `https://esahubble.org/images/<id>/` (Hubble, "heic…/potw…/opo…"). Screen-size JPEGs: `https://cdn.esawebb.org/archives/images/screen/<id>.jpg`, `https://cdn.esahubble.org/archives/images/screen/<id>.jpg`. Licence: CC BY 4.0 (ESA/Webb, ESA/Hubble, NASA, CSA, STScI). The images are not embedded in Webble; each preset links to its page.

Two picks were dropped after viewing: `weic2402a` (a CEERS diagram, not a picture) and `carinanebula3` (duplicate of the Cosmic Cliffs).

## Measurements used to tune the presets

Measured in a browser on a centre-square crop resized to 256×256 (sRGB, 0–255). Columns: luminance percentiles p5/p50/p95; `st` = count of local maxima brighter than their 5×5 ring by >45 (rough star count); `cv` = fraction of pixels with luminance >40 (nebula cover); `br` = mean colour of the brightest 2%; then a 5-colour k-means palette, dark to light, as `colour:percent`.

```
weic2209a 16/23/79  st249  cv0.16 br#b0a49c #111212:24 #171718:44 #252424:21 #4e4343:8 #a2948f:3
weic2305a 12/16/84  st315  cv0.14 br#9c9392 #0e0e0d:48 #131212:26 #241e1e:14 #473c3c:8 #867b7a:4
weic2429a 9/13/64   st157  cv0.09 br#988a94 #0a0a0b:35 #0e0e0f:39 #1a1719:16 #433535:7 #897982:3
weic2205a 32/77/151 st323  cv0.91 br#d2beb0 #2a2536:20 #284f8e:26 #734034:25 #a46d50:21 #ad9e9e:7
weic2216a 34/67/146 st490  cv0.89 br#cdc097 #23304e:45 #674136:10 #41537b:21 #8b6657:17 #aa9d8c:8
weic2212a 19/68/169 st156  cv0.77 br#dccdc8 #1b1919:21 #3e312e:26 #6b483d:24 #8e7268:19 #baa9a4:10
weic2301a 15/32/115 st358  cv0.37 br#c7a29c #121213:30 #201c21:28 #372b32:22 #664650:14 #a87e80:7
weic2411a 12/28/163 st69   cv0.35 br#bcc8d4 #150e0e:31 #2f1416:26 #571a1c:15 #4c4965:15 #919cb6:13
weic2407a 19/48/145 st208  cv0.58 br#d2b5b9 #1c171b:30 #362529:24 #5e393c:19 #8e5559:17 #b7909a:9
weic2415a 12/45/165 st68   cv0.58 br#cdcfbf #121116:24 #312222:29 #4e3536:23 #7f5a5d:15 #aba6a3:10
weic2316a 18/47/179 st37   cv0.59 br#dddec6 #181718:25 #2d262a:29 #503d42:21 #816467:14 #bdb1a9:10
weic2513a 26/64/156 st236  cv0.8  br#c1d3d6 #2d2122:31 #5d3a2a:25 #3e495a:20 #876352:17 #9aadb2:8
weic2518a 35/99/209 st415  cv0.92 br#ebeae7 #172a56:18 #1f4f89:26 #686880:23 #ab8d8a:20 #dac7bb:13
weic2619a 20/68/155 st127  cv0.74 br#cfb8a0 #1c2020:30 #0f3660:10 #52452e:24 #7d6b53:21 #b3917f:15
weic2320a 16/83/188 st57   cv0.74 br#e9d6cf #1a171e:26 #3b394c:22 #4f6a82:19 #bd7865:17 #c8aea7:17
weic2601a 18/41/143 st745  cv0.51 br#d3b57e #181823:46 #4b2b2a:18 #3c3956:7 #834f3f:18 #b68e64:10
weic2326a 12/112/196 st104 cv0.82 br#e3dfd9 #1c1410:19 #514034:19 #766f6a:24 #939496:24 #c2c1c0:13
weic2330a 11/42/129 st405  cv0.52 br#c7a4b4 #0e0f13:30 #222027:20 #3a3540:24 #615462:17 #a38495:8
weic2208a 10/14/118 st129  cv0.19 br#dabcb6 #0d0c0a:42 #12100f:31 #292225:12 #5b4b56:9 #b79899:5
weic2211a 7/16/145  st133  cv0.3  br#f5bdbe #0c0908:32 #16100f:36 #3f2e32:10 #7c535d:14 #d18f94:9
potm2209a 18/59/147 st475  cv0.71 br#c7bbc0 #191617:19 #312a2b:28 #4d4545:24 #6c686d:19 #9e979f:10
weic2427a 15/33/165 st41   cv0.43 br#b4cbef #131316:35 #1c202b:24 #2f4057:14 #517295:14 #86a6d4:13
weic2425a 22/66/154 st354  cv0.76 br#d1bdb8 #231a1e:25 #423339:27 #62545f:19 #9d6973:16 #aa94a8:12
heic0406a 8/12/34   st136  cv0.04 br#897259 #0a0907:23 #0c0c0a:49 #13110d:23 #3a3023:4 #a4896d:1
heic0206a 13/19/73  st37   cv0.12 br#9ea197 #0f0d12:24 #141216:47 #1d1e1f:18 #404542:8 #999d93:2
heic0814a 15/21/86  st156  cv0.16 br#c1af87 #111013:33 #181515:35 #2b211a:20 #59442c:9 #b09b74:3
potw2050a 14/16/75  st65   cv0.12 br#a9896c #0f0e10:41 #101113:38 #221e18:10 #533a25:7 #977558:4
heic1501a 40/81/128 st132  cv0.95 br#a2b6a2 #3a2026:12 #4b3d43:22 #40566a:33 #715f4d:20 #6a868f:12
heic1509a 17/54/189 st358  cv0.65 br#dcd8e6 #17161b:27 #3c292a:28 #6b4247:19 #987481:14 #beb2ca:13
heic2007a 11/28/117 st79   cv0.33 br#97b4cc #100d0d:34 #241b1e:26 #502019:23 #8f4a32:10 #4a80ac:8
heic1608a 23/48/131 st22   cv0.63 br#9fafb3 #2a1928:38 #283444:30 #50544f:17 #18789e:10 #999078:5
heic1307a 9/60/128  st149  cv0.69 br#a0adb7 #0d0e15:27 #2f333a:12 #5c322a:26 #5c585d:25 #83888f:10
heic1007a 44/85/173 st162  cv0.97 br#d8d6b5 #2f393b:26 #455878:29 #704e42:17 #82788b:19 #c2b29e:9
heic0910e 37/59/153 st169  cv0.88 br#e4bb8a #0d324d:42 #154e5f:19 #3a4552:19 #6e6768:11 #c1997b:9
heic0515a 0/40/195  st387  cv0.5  br#dee3e4 #030202:42 #2e2112:12 #5a4f30:14 #7e896c:16 #aabfc5:15
heic1808a 37/81/158 st25   cv0.93 br#c2d1be #312c2d:23 #6f4636:22 #455666:26 #90685e:16 #a099a3:13
heic0601a 13/51/119 st42   cv0.61 br#dfaeb3 #101116:22 #2b2323:25 #523832:25 #7d5253:22 #c68a98:5
heic1105a 38/84/162 st468  cv0.94 br#cec2bb #29262c:13 #443e40:26 #5e5754:29 #83766e:21 #b1a298:11
heic1310a 7/11/177  st9    cv0.32 br#bed3c5 #0c0a06:65 #542805:8 #266496:8 #c07331:10 #a3b5ad:10
heic0910h 4/12/153  st67   cv0.33 br#cdbdd3 #070605:50 #1a150b:14 #452e14:15 #7f5240:11 #ae92a6:11
heic1520a 9/40/163  st328  cv0.5  br#dcc9c0 #150d0e:31 #2a1f21:24 #4d3c48:18 #7d6376:17 #bd9ea9:10
heic0506a 7/59/145  st76   cv0.66 br#dfc4b0 #081012:25 #272b2c:21 #484646:25 #7b6b65:23 #bfa295:7
opo0328a  16/69/194 st41   cv0.7  br#e3e0ee #171916:27 #34332e:22 #5c5651:21 #8b8585:16 #c1bcc9:14
heic0602a 6/45/157  st195  cv0.54 br#d8cabf #0e0b0c:28 #232020:23 #413d41:24 #686569:18 #b1a6a0:8
potw1345a 10/62/171 st123  cv0.64 br#e2ced3 #121112:27 #2c2b2b:22 #544c49:22 #84706b:18 #b6a6b6:12
heic0910i 5/14/134  st103  cv0.24 br#dbc5b2 #060709:41 #141010:25 #2f251f:17 #6b4d3a:10 #b89d89:6
heic0715a 17/57/159 st514  cv0.69 br#dcdce3 #1c161a:24 #3e2a23:28 #684236:26 #a66c5b:15 #bab6b8:7
potw1751a 20/34/148 st1471 cv0.41 br#d2cccb #171719:35 #222124:27 #39373b:18 #656166:13 #aaa5a8:8
heic1110a 29/83/182 st213  cv0.88 br#e0d0bb #262226:19 #443f42:28 #6a5c58:22 #968073:18 #c0b1a4:13
```
