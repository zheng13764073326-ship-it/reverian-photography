import type {CameraBack} from '../lib/print-studio/model';

// LCD bounds are normalized to each finished rear photograph, excluding its bezel.
export const cameraBacks:Record<string,CameraBack>={
 "sony-a6000": {
  image:"/images/print-studio/backs/sony-a6000.webp", screen:[0.09333,0.36306,0.51333,0.55414],
  aliases:["ILCE-6000"], source:"https://www.sony.jp/ichigan/products/ILCE-6000/", credit:"机背图片 · Sony"
 },
 "sony-a6100": {
  image:"/images/print-studio/backs/sony-a6100.webp", screen:[0.1,0.36538,0.51,0.55769],
  aliases:["ILCE-6100"], source:"https://www.sony.jp/ichigan/products/ILCE-6100/", credit:"机背图片 · Sony"
 },
 "sony-a6400": {
  image:"/images/print-studio/backs/sony-a6400.webp", screen:[0.1,0.36538,0.51,0.55769],
  aliases:["ILCE-6400"], source:"https://www.sony.jp/ichigan/products/ILCE-6400/", credit:"机背图片 · Sony"
 },
 "sony-a6600": {
  image:"/images/print-studio/backs/sony-a6600.webp", screen:[0.09,0.36875,0.51,0.55],
  aliases:["ILCE-6600"], source:"https://www.sony.jp/ichigan/products/ILCE-6600/", credit:"机背图片 · Sony"
 },
 "sony-a6700": {
  image:"/images/print-studio/backs/sony-a6700.webp", screen:[0.17,0.32515,0.48333,0.59509],
  aliases:["ILCE-6700"], source:"https://www.sony.jp/ichigan/products/ILCE-6700/", credit:"机背图片 · Sony"
 },
 "sony-zv-e10": {
  image:"/images/print-studio/backs/sony-zv-e10.webp", screen:[0.18,0.19745,0.48667,0.70064],
  aliases:["ZV-E10"], source:"https://www.sony.jp/ichigan/products/ZV-E10/", credit:"机背图片 · Sony"
 },
 "sony-zv-e10-ii": {
  image:"/images/print-studio/backs/sony-zv-e10-ii.webp", screen:[0.18,0.24848,0.51,0.61818],
  aliases:["ZV-E10M2","ZV-E10 II"], source:"https://www.sony.jp/ichigan/products/ZV-E10M2/", credit:"机背图片 · Sony"
 },
 "sony-rx100-iii": {
  image:"/images/print-studio/backs/sony-rx100-iii.webp", screen:[0.05333,0.17734,0.57,0.72414],
  corners:[[0.05333,0.17734],[0.62333,0.24631],[0.62333,0.90148],[0.05333,0.82759]],
  aliases:["RX100M3","RX100 III","DSC-RX100M3"], source:"https://www.sony.jp/cyber-shot/products/DSC-RX100M3/", credit:"机背图片 · Sony"
 },
 "sony-a7-iii": {
  image:"/images/print-studio/backs/sony-a7-iii.webp", screen:[0.16667,0.43333,0.44667,0.47619],
  aliases:["A73","A7M3","ILCE-7M3"], source:"https://www.sony.jp/ichigan/products/ILCE-7M3/", credit:"机背图片 · Sony"
 },
 "sony-a7c": {
  image:"/images/print-studio/backs/sony-a7c.webp", screen:[0.17333,0.28931,0.44667,0.64151],
  aliases:["ILCE-7C"], source:"https://www.sony.jp/ichigan/products/ILCE-7C/", credit:"机背图片 · Sony"
 },
 "sony-a7c-ii": {
  image:"/images/print-studio/backs/sony-a7c-ii.webp", screen:[0.16833,0.34356,0.47,0.58282],
  aliases:["A7C2","A7CM2","ILCE-7CM2"], source:"https://www.sony.com.sg/interchangeable-lens-cameras/products/ilce-7cm2", credit:"机背图片 · Sony"
 },
 "sony-a7-iv": {
  image:"/images/print-studio/backs/sony-a7-iv.webp", screen:[0.16333,0.45366,0.44667,0.43902],
  aliases:["A74","A7M4","ILCE-7M4"], source:"https://www.sony.jp/ichigan/products/ILCE-7M4/", credit:"机背图片 · Sony"
 },
 "sony-a7r-iv": {
  image:"/images/print-studio/backs/sony-a7r-iv.webp", screen:[0.16667,0.43541,0.43333,0.46411],
  aliases:["A7R4","ILCE-7RM4"], source:"https://www.sony.jp/ichigan/products/ILCE-7RM4/", credit:"机背图片 · Sony"
 },
 "sony-a7r-v": {
  image:"/images/print-studio/backs/sony-a7r-v.webp", screen:[0.13333,0.42512,0.47667,0.46377],
  aliases:["A7R5","ILCE-7RM5"], source:"https://www.sony.jp/ichigan/products/ILCE-7RM5/", credit:"机背图片 · Sony"
 },
 "canon-m50-ii": {
  image:"/images/print-studio/backs/canon-m50-ii.webp", screen:[0.15667,0.41204,0.51667,0.47222],
  aliases:["EOS M50m2","M50 II","M50 Mark II","EOS Kiss M2"], source:"https://www.adorama.com/icam50m2b.html", credit:"机背图片 · Adorama"
 },
 "canon-r100": {
  image:"/images/print-studio/backs/canon-r100.webp", screen:[0.16333,0.41778,0.52667,0.46667],
  aliases:["R100"], source:"https://sg.canon/en/consumer/eos-r100-body/product", credit:"机背图片 · Canon"
 },
 "canon-r50": {
  image:"/images/print-studio/backs/canon-r50.webp", screen:[0.14667,0.40889,0.53333,0.47111],
  aliases:["R50"], source:"https://sg.canon/en/consumer/eos-r50-body/product", credit:"机背图片 · Canon"
 },
 "canon-r10": {
  image:"/images/print-studio/backs/canon-r10.webp", screen:[0.18667,0.45,0.51333,0.47273],
  aliases:["R10"], source:"https://sg.canon/en/consumer/eos-r10-body/product", credit:"机背图片 · Canon"
 },
 "canon-r7": {
  image:"/images/print-studio/backs/canon-r7.webp", screen:[0.14,0.42925,0.47667,0.45283],
  aliases:["R7"], source:"https://sg.canon/en/consumer/eos-r7-body/product", credit:"机背图片 · Canon"
 },
 "canon-rp": {
  image:"/images/print-studio/backs/canon-rp.webp", screen:[0.17667,0.43719,0.48,0.48241],
  aliases:["RP"], source:"https://www.adorama.com/carp.html", credit:"机背图片 · Adorama"
 },
 "canon-r8": {
  image:"/images/print-studio/backs/canon-r8.webp", screen:[0.14667,0.44279,0.47333,0.47264],
  aliases:["R8"], source:"https://sg.canon/en/consumer/eos-r8-body/product", credit:"机背图片 · Canon"
 },
 "canon-r6": {
  image:"/images/print-studio/backs/canon-r6.webp", screen:[0.12667,0.46789,0.46667,0.42661],
  aliases:["R6"], source:"https://www.adorama.com/car6.html", credit:"机背图片 · Adorama"
 },
 "canon-r6-ii": {
  image:"/images/print-studio/backs/canon-r6-ii.webp", screen:[0.13333,0.47032,0.46,0.42009],
  aliases:["EOS R6m2","R6 II","R6 Mark II"], source:"https://sg.canon/en/consumer/eos-r6-mark-ii-body/product", credit:"机背图片 · Canon"
 },
 "canon-r5": {
  image:"/images/print-studio/backs/canon-r5.webp", screen:[0.13,0.44292,0.48667,0.45205],
  aliases:["R5"], source:"https://sg.canon/en/consumer/eos-r5-body/product", credit:"机背图片 · Canon"
 },
 "nikon-d5300": {
  image:"/images/print-studio/backs/nikon-d5300.webp", screen:[0.13636,0.41333,0.54196,0.46667],
  aliases:[], source:"https://nij.nikon.com/products/lineup/slr/d5300/", credit:"机背图片 · Nikon"
 },
 "nikon-d5500": {
  image:"/images/print-studio/backs/nikon-d5500.webp", screen:[0.13636,0.42222,0.54545,0.46222],
  aliases:[], source:"https://www.adorama.com/inkd5500b.html", credit:"机背图片 · Adorama"
 },
 "nikon-d7200": {
  image:"/images/print-studio/backs/nikon-d7200.webp", screen:[0.16327,0.44,0.47279,0.46222],
  aliases:[], source:"https://nij.nikon.com/products/lineup/slr/d7200/", credit:"机背图片 · Nikon"
 },
 "nikon-z30": {
  image:"/images/print-studio/backs/nikon-z30.webp", screen:[0.13,0.34503,0.47333,0.55556],
  aliases:[], source:"https://imaging.nikon.com/imaging/lineup/mirrorless/z_30/", credit:"机背图片 · Nikon"
 },
 "nikon-z50": {
  image:"/images/print-studio/backs/nikon-z50.webp", screen:[0.11,0.43925,0.51,0.48131],
  aliases:[], source:"https://imaging.nikon.com/imaging/lineup/mirrorless/z_50/", credit:"机背图片 · Nikon"
 },
 "nikon-z50-ii": {
  image:"/images/print-studio/backs/nikon-z50-ii.webp", screen:[0.15667,0.45024,0.49,0.46919],
  aliases:["Nikon Z50_2"], source:"https://imaging.nikon.com/imaging/lineup/mirrorless/z50_2/", credit:"机背图片 · Nikon"
 },
 "nikon-z5": {
  image:"/images/print-studio/backs/nikon-z5.webp", screen:[0.12667,0.46296,0.47667,0.44907],
  aliases:[], source:"https://imaging.nikon.com/imaging/lineup/mirrorless/z_5/", credit:"机背图片 · Nikon"
 },
 "nikon-z5-ii": {
  image:"/images/print-studio/backs/nikon-z5-ii.webp", screen:[0.14667,0.46512,0.48,0.45116],
  aliases:["Nikon Z5_2"], source:"https://imaging.nikon.com/imaging/lineup/mirrorless/z5_2/", credit:"机背图片 · Nikon"
 },
 "nikon-z6": {
  image:"/images/print-studio/backs/nikon-z6.webp", screen:[0.13333,0.46759,0.47333,0.43981],
  aliases:[], source:"https://imaging.nikon.com/imaging/lineup/mirrorless/z_6/", credit:"机背图片 · Nikon"
 },
 "nikon-z6-ii": {
  image:"/images/print-studio/backs/nikon-z6-ii.webp", screen:[0.13333,0.46759,0.47333,0.43519],
  aliases:["Nikon Z6_2"], source:"https://imaging.nikon.com/imaging/lineup/mirrorless/z_6_2/", credit:"机背图片 · Nikon"
 },
 "nikon-z6-iii": {
  image:"/images/print-studio/backs/nikon-z6-iii.webp", screen:[0.14333,0.45455,0.46333,0.44498],
  aliases:["Nikon Z6_3"], source:"https://imaging.nikon.com/imaging/lineup/mirrorless/z6_3/", credit:"机背图片 · Nikon"
 },
 "nikon-z7-ii": {
  image:"/images/print-studio/backs/nikon-z7-ii.webp", screen:[0.13333,0.46977,0.47333,0.43721],
  aliases:["Nikon Z7_2"], source:"https://imaging.nikon.com/imaging/lineup/mirrorless/z_7_2/", credit:"机背图片 · Nikon"
 },
 "nikon-zf": {
  image:"/images/print-studio/backs/nikon-zf.webp", screen:[0.13667,0.4902,0.44333,0.42647],
  aliases:[], source:"https://imaging.nikon.com/imaging/lineup/mirrorless/z_f/", credit:"机背图片 · Nikon"
 },
 "fuji-xt20": {
  image:"/images/print-studio/backs/fuji-xt20.webp", screen:[0.13,0.40102,0.54667,0.53807],
  aliases:[], source:"https://www.adorama.com/ifjxt20s.html", credit:"机背图片 · Adorama"
 },
 "fuji-xt30-iii": {
  image:"/images/print-studio/backs/fuji-xt30-iii.webp", screen:[0.14,0.40102,0.49333,0.50761],
  aliases:[], source:"https://fujifilm-houseofphotography.com.au/products/fujifilm-x-t30-iii-black", credit:"机背图片 · Fujifilm"
 },
 "fuji-xm5": {
  image:"/images/print-studio/backs/fuji-xm5.webp", screen:[0.16667,0.25581,0.54,0.65698],
  aliases:[], source:"https://fujifilm-houseofphotography.com.au/products/fujifilm-x-m5-black", credit:"机背图片 · Fujifilm"
 },
 "fuji-xs10": {
  image:"/images/print-studio/backs/fuji-xs10.webp", screen:[0.16333,0.42347,0.48333,0.4949],
  aliases:[], source:"https://fujifilm-houseofphotography.com.au/products/fujifilm-x-s10", credit:"机背图片 · Fujifilm"
 },
 "fuji-xs20": {
  image:"/images/print-studio/backs/fuji-xs20.webp", screen:[0.16,0.41579,0.5,0.51579],
  aliases:[], source:"https://fujifilm-houseofphotography.com.au/products/fujifilm-x-s20", credit:"机背图片 · Fujifilm"
 },
 "fuji-xt4": {
  image:"/images/print-studio/backs/fuji-xt4.webp", screen:[0.14667,0.42714,0.44333,0.45729],
  aliases:[], source:"https://fujifilm-houseofphotography.com.au/products/fujifilm-x-t4-black", credit:"机背图片 · Fujifilm"
 },
 "fuji-xt5": {
  image:"/images/print-studio/backs/fuji-xt5.webp", screen:[0.15,0.44279,0.46333,0.46269],
  aliases:[], source:"https://fujifilm-houseofphotography.com.au/products/fujifilm-x-t5-black", credit:"机背图片 · Fujifilm"
 },
 "fuji-xt50": {
  image:"/images/print-studio/backs/fuji-xt50.webp", screen:[0.14333,0.43455,0.48333,0.49215],
  aliases:[], source:"https://fujifilm-houseofphotography.com.au/products/fujifilm-x-t50-black", credit:"机背图片 · Fujifilm"
 },
 "fuji-xh2": {
  image:"/images/print-studio/backs/fuji-xh2.webp", screen:[0.13333,0.47343,0.46667,0.45894],
  aliases:[], source:"https://fujifilm-houseofphotography.com.au/products/fujifilm-x-h2", credit:"机背图片 · Fujifilm"
 },
 "fuji-x100vi": {
  image:"/images/print-studio/backs/fuji-x100vi.webp", screen:[0.12,0.33533,0.46333,0.56287],
  aliases:[], source:"https://fujifilm-houseofphotography.com.au/products/fujifilm-x100vi-black", credit:"机背图片 · Fujifilm"
 },
 "panasonic-g100d": {
  image:"/images/print-studio/backs/panasonic-g100d.webp", screen:[0.18667,0.41872,0.52,0.51232],
  aliases:["DC-G100D","G100D"], source:"https://carmarthencameras.com/products/panasonic-lumix-dc-g100d-mirrorless-camera-with-12-32mm-lens-dc-g100dkebk", credit:"机背图片 · Carmarthen Cameras"
 },
 "panasonic-gx85": {
  image:"/images/print-studio/backs/panasonic-gx85.webp", screen:[0.13,0.32353,0.48333,0.57647],
  aliases:["DMC-GX7MK2","DMC-GX85","DMC-GX80","GX85","GX80","GX7MK2"], source:"https://www.adorama.com/ipcgx85b.html", credit:"机背图片 · Adorama"
 },
 "panasonic-g85": {
  image:"/images/print-studio/backs/panasonic-g85.webp", screen:[0.18,0.44279,0.46667,0.46269],
  aliases:["DMC-G8","DMC-G85","DMC-G80","G85","G80","G8"], source:"https://www.adorama.com/ipcdmcg85.html", credit:"机背图片 · Adorama"
 },
 "panasonic-g9": {
  image:"/images/print-studio/backs/panasonic-g9.webp", screen:[0.16333,0.49749,0.42,0.42211],
  aliases:["DC-G9","G9"], source:"https://www.adorama.com/ipcg9.html", credit:"机背图片 · Adorama"
 },
 "panasonic-lx10": {
  image:"/images/print-studio/backs/panasonic-lx10.webp", screen:[0.08667,0.20455,0.60333,0.6875],
  aliases:["DMC-LX10","DMC-LX15","LX10","LX15"], source:"https://bccamera.com/panasonic-dmc-lx10-black/", credit:"机背图片 · Broadway Camera"
 },
 "panasonic-s5": {
  image:"/images/print-studio/backs/panasonic-s5.webp", screen:[0.16,0.5,0.45333,0.4381],
  aliases:["DC-S5","S5"], source:"https://www.adorama.com/pcs5.html", credit:"机背图片 · Adorama"
 },
 "panasonic-s5-ii": {
  image:"/images/print-studio/backs/panasonic-s5-ii.webp", screen:[0.16498,0.52889,0.46465,0.40889],
  aliases:["DC-S5M2","S5II","S52"], source:"https://shop.panasonic.com/products/s5m2-full-frame-mirrorless-camera-20-60mm-f3-5-5-6-lens", credit:"机背图片 · Panasonic"
 },
 "panasonic-s9": {
  image:"/images/print-studio/backs/panasonic-s9.webp", screen:[0.04333,0.35514,0.30333,0.56075],
  aliases:["DC-S9","S9"], source:"https://shop.panasonic.com/products/lumix-s9-full-frame-mirrorless-camera", credit:"机背图片 · Panasonic"
 },
 "olympus-em10-iii": {
  image:"/images/print-studio/backs/olympus-em10-iii.webp", screen:[0.11667,0.40513,0.49333,0.50769],
  aliases:["E-M10 Mark III","E-M10MarkIII","E-M10 3"], source:"https://www.adorama.com/iomem103b.html", credit:"机背图片 · Adorama"
 },
 "olympus-em5-ii": {
  image:"/images/print-studio/backs/olympus-em5-ii.webp", screen:[0.05,0.4065,0.3,0.49593],
  aliases:["E-M5 Mark II","E-M5MarkII","E-M5 2"], source:"https://www.adorama.com/iomem5m2b.html", credit:"机背图片 · Adorama"
 },
 "olympus-em1-iii": {
  image:"/images/print-studio/backs/olympus-em1-iii.webp", screen:[0.15,0.45813,0.44667,0.4532],
  aliases:["E-M1 Mark III","E-M1MarkIII","E-M1 3"], source:"https://www.olympus.es/company/es/novedades/notas-de-prensa/2020-02-12t10-00-00/nueva-om-d-e-m1-mark-iii-fotografía-profesional-sin-límites-25024-es.html", credit:"机背图片 · OM SYSTEM"
 },
 "om-system-om5-ii": {
  image:"/images/print-studio/backs/om-system-om5-ii.webp", screen:[0.14667,0.43367,0.47667,0.4898],
  aliases:["OM-5MarkII","OM-5 Mark II"], source:"https://thecamerastore.com/products/om-system-om-5-mark-ii-body", credit:"机背图片 · The Camera Store"
 },
 "om-system-om1": {
  image:"/images/print-studio/backs/om-system-om1.webp", screen:[0.15333,0.43137,0.46333,0.45588],
  aliases:["OM-1"], source:"https://www.adorama.com/iomom1.html", credit:"机背图片 · Adorama"
 },
 "ricoh-gr-ii": {
  image:"/images/print-studio/backs/ricoh-gr-ii.webp", screen:[0.06,0.24405,0.51333,0.67262],
  aliases:[], source:"https://www.adorama.com/ircgr2n.html", credit:"机背图片 · Adorama"
 },
 "ricoh-gr-iii": {
  image:"/images/print-studio/backs/ricoh-gr-iii.webp", screen:[0.06667,0.21714,0.57333,0.66286],
  aliases:[], source:"https://www.ricoh-imaging.co.jp/english/products/gr-3/spec/exterior.html", credit:"机背图片 · Ricoh"
 },
 "ricoh-gr-iv": {
  image:"/images/print-studio/backs/ricoh-gr-iv.webp", screen:[0.05667,0.26857,0.58,0.64],
  aliases:[], source:"https://thecamerastore.com/products/ricoh-gr-iv", credit:"机背图片 · The Camera Store"
 },
 "fuji-xt10": {
  image:"/images/print-studio/backs/fuji-xt10.webp", screen:[0.16333,0.41117,0.50667,0.52284],
  aliases:[], source:"https://www.adorama.com/ifjxt10s.html", credit:"机背图片 · Adorama"
 },
 "fuji-xt30-ii": {
  image:"/images/print-studio/backs/fuji-xt30-ii.webp", screen:[0.13667,0.40415,0.5,0.51813],
  aliases:[], source:"https://fujifilm-houseofphotography.com.au/products/fujifilm-x-t30-ii-black", credit:"机背图片 · Fujifilm"
 },
 "fuji-xh2s": {
  image:"/images/print-studio/backs/fuji-xh2s.webp", screen:[0.13333,0.47087,0.46667,0.46602],
  aliases:[], source:"https://fujifilm-houseofphotography.com.au/products/fujifilm-x-h2s", credit:"机背图片 · Fujifilm"
 },
 "panasonic-s5-iix": {
  image:"/images/print-studio/backs/panasonic-s5-iix.webp", screen:[0.16498,0.52889,0.46465,0.40889],
  aliases:["DC-S5M2X","S5IIX","S52X"], source:"https://shop.panasonic.com/products/s5m2x-full-frame-mirrorless-camera-body", credit:"机背图片 · Panasonic"
 },
 "olympus-em10-ii": {
  image:"/images/print-studio/backs/olympus-em10-ii.webp", screen:[0.12333,0.41327,0.49667,0.5102],
  aliases:["E-M10 Mark II","E-M10MarkII","E-M10 2"], source:"https://www.adorama.com/iomem10m2b.html", credit:"机背图片 · Adorama"
 },
 "olympus-em1-ii": {
  image:"/images/print-studio/backs/olympus-em1-ii.webp", screen:[0.15,0.4604,0.46,0.45545],
  aliases:["E-M1 Mark II","E-M1MarkII","E-M1 2"], source:"https://www.adorama.com/iomem1m2.html", credit:"机背图片 · Adorama"
 },
 "gh5-closed": {
  image:"/images/print-studio/backs/gh5-closed.webp", screen:[0.18333,0.47236,0.45667,0.46734],
  aliases:["DC-GH5","GH5","LUMIX GH5"], source:"https://www.adorama.com/ipcdcgh5.html", credit:"机背图片 · Adorama"
 },
 "gh5-open": {
  image:"/images/print-studio/lumix-gh5-back.webp", screen:[0.06,0.49254,0.29667,0.3806],
  corners:[[0.067,0.49],[0.357,0.499],[0.356,0.868],[0.057,0.862]],
  aliases:["DC-GH5","GH5","LUMIX GH5"], source:"https://commons.wikimedia.org/wiki/File:Panasonic.Lumix.DC-GH5.back.jpg", credit:"GH5 机背摄影 · Bautsch / CC0"
 },
};
