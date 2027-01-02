/*!
 * Smart Spaces Suite — MiBoxer Capacitive Stencil Studio & Catalog
 * Copyright (C) 2025-2026 Paul Craton (You-Automate)
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
var MBX_SVG_NS = "http://www.w3.org/2000/svg";
;(function() { /* MBX_CAT_SAFE_IIFE_GUARD */
// Hardware-Accurate MiBoxer SVG Catalog (Shared by ESP32 Hub /remotes-ui & Homebridge v2.0)
(function(root){
  const MODELS = [
    // ================= 1. PANEL REMOTES (White & Black Editions) =================
    {id:'B8',    base:'B8',    finish:'white', cat:'panel', proto:'fut089',  zones:8, pcbFamily:'b8_panel_8z', stencilCapable:true, stencilSupport:'full', silentZoneLatchPads:true, dualModeLeftSlider:['kelvin','saturation'], name:'B8 Smart Panel (White)',   sub:'8-Zone RGB+CCT Glass Panel', layout:'b8'},
    {id:'B8-B',  base:'B8',    finish:'black', cat:'panel', proto:'fut089',  zones:8, pcbFamily:'b8_panel_8z', stencilCapable:true, stencilSupport:'full', silentZoneLatchPads:true, dualModeLeftSlider:['kelvin','saturation'], name:'B8-B Smart Panel (Black)', sub:'8-Zone RGB+CCT Glass Panel', layout:'b8'},
    {id:'B4',    base:'B4',    finish:'white', cat:'panel', proto:'fut089', altProtos:['rgb_cct'], zones:4, pcbFamily:'b4_panel_4z', stencilCapable:true, stencilSupport:'full', transmittingZoneRockers:true, separateCctSatSliders:true, name:'B4 / T4 Panel (White)',    sub:'4-Zone RGB+CCT Strip Panel', layout:'b_strip', kind:'b4'},
    {id:'B4-B',  base:'B4',    finish:'black', cat:'panel', proto:'fut089', altProtos:['rgb_cct'], zones:4, pcbFamily:'b4_panel_4z', stencilCapable:true, stencilSupport:'full', transmittingZoneRockers:true, separateCctSatSliders:true, name:'B4-B / T4 Panel (Black)',  sub:'4-Zone RGB+CCT Strip Panel', layout:'b_strip', kind:'b4'},
    {id:'B3',    base:'B3',    finish:'white', cat:'panel', proto:'fut089', altProtos:['rgbw'],    zones:4, pcbFamily:'b3_panel_4z', stencilCapable:true, stencilSupport:'full', transmittingZoneRockers:true, noSat:true, name:'B3 / T3 Panel (White)',    sub:'4-Zone RGBW Strip Panel',    layout:'b_strip', kind:'b3'},
    {id:'B3-B',  base:'B3',    finish:'black', cat:'panel', proto:'fut089', altProtos:['rgbw'],    zones:4, pcbFamily:'b3_panel_4z', stencilCapable:true, stencilSupport:'full', transmittingZoneRockers:true, noSat:true, name:'B3-B / T3 Panel (Black)',  sub:'4-Zone RGBW Strip Panel',    layout:'b_strip', kind:'b3'},
    {id:'B2',    base:'B2',    finish:'white', cat:'panel', proto:'fut089', altProtos:['fut091'],  zones:4, pcbFamily:'b2_panel_4z', stencilCapable:true, stencilSupport:'full', singleZoneFixed:true, name:'B2 / T2 Panel (White)',    sub:'4-Zone CCT Strip Panel',     layout:'b_strip', kind:'b2'},
    {id:'B2-B',  base:'B2',    finish:'black', cat:'panel', proto:'fut089', altProtos:['fut091'],  zones:4, pcbFamily:'b2_panel_4z', stencilCapable:true, stencilSupport:'full', singleZoneFixed:true, name:'B2-B / T2 Panel (Black)',  sub:'4-Zone CCT Strip Panel',     layout:'b_strip', kind:'b2'},
    {id:'B1',    base:'B1',    finish:'white', cat:'panel', proto:'fut089', altProtos:['cct'],     zones:4, pcbFamily:'b1_panel_4z', stencilCapable:true, stencilSupport:'full', singleZoneFixed:true, name:'B1 / T1 Panel (White)',    sub:'4-Zone Brightness Panel',    layout:'b_strip', kind:'b1'},
    {id:'B1-B',  base:'B1',    finish:'black', cat:'panel', proto:'fut089', altProtos:['cct'],     zones:4, pcbFamily:'b1_panel_4z', stencilCapable:true, stencilSupport:'full', singleZoneFixed:true, name:'B1-B / T1 Panel (Black)',  sub:'4-Zone Brightness Panel',    layout:'b_strip', kind:'b1'},
    {id:'T1',    base:'T1',    finish:'white', cat:'panel', proto:'fut089', altProtos:['cct'],     zones:4, pcbFamily:'b1_panel_4z', dimensionsMm:'86×86×33', stencilCapable:true, stencilSupport:'full', singleZoneFixed:true, name:'T1 AC Glass Panel (White)', sub:'4-Zone Brightness AC Mains Panel', layout:'b_strip', kind:'b1'},
    {id:'T1-B',  base:'T1',    finish:'black', cat:'panel', proto:'fut089', altProtos:['cct'],     zones:4, pcbFamily:'b1_panel_4z', dimensionsMm:'86×86×33', stencilCapable:true, stencilSupport:'full', singleZoneFixed:true, name:'T1-B AC Glass Panel (Black)', sub:'4-Zone Brightness AC Mains Panel', layout:'b_strip', kind:'b1'},
    {id:'T2',    base:'T2',    finish:'white', cat:'panel', proto:'fut089', altProtos:['fut091'],  zones:4, pcbFamily:'b2_panel_4z', dimensionsMm:'86×86×33', stencilCapable:true, stencilSupport:'full', singleZoneFixed:true, name:'T2 AC Glass Panel (White)', sub:'4-Zone CCT AC Mains Panel', layout:'b_strip', kind:'b2'},
    {id:'T2-B',  base:'T2',    finish:'black', cat:'panel', proto:'fut089', altProtos:['fut091'],  zones:4, pcbFamily:'b2_panel_4z', dimensionsMm:'86×86×33', stencilCapable:true, stencilSupport:'full', singleZoneFixed:true, name:'T2-B AC Glass Panel (Black)', sub:'4-Zone CCT AC Mains Panel', layout:'b_strip', kind:'b2'},
    {id:'T3',    base:'T3',    finish:'white', cat:'panel', proto:'fut089', altProtos:['rgbw'],    zones:4, pcbFamily:'b3_panel_4z', dimensionsMm:'86×86×33', stencilCapable:true, stencilSupport:'full', transmittingZoneRockers:true, noSat:true, name:'T3 AC Glass Panel (White)', sub:'4-Zone RGBW AC Mains Panel', layout:'b_strip', kind:'b3'},
    {id:'T3-B',  base:'T3',    finish:'black', cat:'panel', proto:'fut089', altProtos:['rgbw'],    zones:4, pcbFamily:'b3_panel_4z', dimensionsMm:'86×86×33', stencilCapable:true, stencilSupport:'full', transmittingZoneRockers:true, noSat:true, name:'T3-B AC Glass Panel (Black)', sub:'4-Zone RGBW AC Mains Panel', layout:'b_strip', kind:'b3'},
    {id:'T4',    base:'T4',    finish:'white', cat:'panel', proto:'fut089', altProtos:['rgb_cct'], zones:4, pcbFamily:'b4_panel_4z', dimensionsMm:'86×86×33', stencilCapable:true, stencilSupport:'full', transmittingZoneRockers:true, separateCctSatSliders:true, name:'T4 AC Glass Panel (White)', sub:'4-Zone RGB+CCT AC Mains Panel', layout:'b_strip', kind:'b4'},
    {id:'T4-B',  base:'T4',    finish:'black', cat:'panel', proto:'fut089', altProtos:['rgb_cct'], zones:4, pcbFamily:'b4_panel_4z', dimensionsMm:'86×86×33', stencilCapable:true, stencilSupport:'full', transmittingZoneRockers:true, separateCctSatSliders:true, name:'T4-B AC Glass Panel (Black)', sub:'4-Zone RGB+CCT AC Mains Panel', layout:'b_strip', kind:'b4'},
    {id:'B0',    base:'B0',    finish:'white', cat:'panel', proto:'fut089', altProtos:['rgb_cct'], zones:1, pcbFamily:'b0_panel_1z', stencilCapable:true, stencilSupport:'full', singleZoneFixed:true, dualModeLeftSlider:['kelvin','saturation'], name:'B0 Panel (White)',         sub:'1-Zone RGB+CCT Wheel Panel', layout:'b0'},
    {id:'B0-B',  base:'B0',    finish:'black', cat:'panel', proto:'fut089', altProtos:['rgb_cct'], zones:1, pcbFamily:'b0_panel_1z', stencilCapable:true, stencilSupport:'full', singleZoneFixed:true, dualModeLeftSlider:['kelvin','saturation'], name:'B0-B Panel (Black)',       sub:'1-Zone RGB+CCT Wheel Panel', layout:'b0'},
    {id:'B5',    base:'B5',    finish:'white', cat:'panel', proto:'fut089',  altProtos:['cct'], zones:4, pcbFamily:'b5_panel_4z', stencilCapable:true, stencilSupport:'full', transmittingZoneRockers:true, noRgb:true, noCct:true, name:'B5 4-Bar Panel (White)',   sub:'4-Zone Brightness + S1..S4 + 60S', layout:'b5'},
    {id:'B5-B',  base:'B5',    finish:'black', cat:'panel', proto:'fut089',  altProtos:['cct'], zones:4, pcbFamily:'b5_panel_4z', stencilCapable:true, stencilSupport:'full', transmittingZoneRockers:true, noRgb:true, noCct:true, name:'B5-B 4-Bar Panel (Black)', sub:'4-Zone Brightness + S1..S4 + 60S', layout:'b5'},
    {id:'U3',    base:'U3',    finish:'white', cat:'panel', proto:'fut089',  altProtos:['rgb_cct','rgbw'], companionHexXor:0x0080, zones:3, noCctSlider:true, stencilCapable:true, stencilSupport:'full', name:'U3 US Panel (RGB+CCT)',    sub:'3-Zone US Portrait Glass (NO Scenes)',   layout:'u_panel', kind:'u3'},
    {id:'U2',    base:'U2',    finish:'white', cat:'panel', proto:'fut089', altProtos:['fut091'],  zones:3, stencilCapable:true, stencilSupport:'full', name:'U2 US Panel (CCT)',        sub:'3-Zone US Portrait Glass (+ 3 Scenes)',   layout:'u_panel', kind:'u2'},
    {id:'U1',    base:'U1',    finish:'white', cat:'panel', proto:'fut089', altProtos:['cct'],     zones:3, stencilCapable:true, stencilSupport:'full', name:'U1 US Panel (Dimmer)',     sub:'3-Zone US Portrait Glass (+ 3 Scenes)',   layout:'u_panel', kind:'u1'},
    {id:'M4',    base:'M4',    finish:'white', cat:'panel', proto:'fut089', altProtos:['rgb_cct'], zones:4, stencilCapable:true, stencilSupport:'full', name:'M4 Italian Panel',         sub:'4-Zone Landscape 7-Column',  layout:'m4'},
    {id:'K4',    base:'K4',    finish:'white', cat:'panel', proto:'fut089', altProtos:['fut020'],  zones:4, dimensionsMm:'86×86×11', stencilCapable:false, stencilSupport:'none', name:'K4 4-Gang Dimmer',         sub:'4 Vertical Piano Push Paddles (CR2032)',   layout:'k4'},
    {id:'ESR2T', base:'ESR2T', finish:'white', cat:'panel', proto:'fut089', altProtos:['cct'], zones:2, dimensionsMm:'86×86', deviceRole:'remote_transmitter', stencilCapable:false, stencilSupport:'none', name:'ESR2T 2-Gang Wireless Panel', sub:'2-Gang AC Wireless Switch Remote (6× Pair)', layout:'esr2t'},
    {id:'ESR2',  base:'ESR2',  finish:'white', cat:'panel', proto:'cct',    zones:2, dimensionsMm:'86×86', deviceRole:'receiver_switch', stencilCapable:false, stencilSupport:'none', name:'ESR2 2-Gang Smart Relay Switch', sub:'230V AC Smart Relay Receiver Switch (Pair via Lights/Switches)', layout:'esr2'},
    {id:'PUSH3',   base:'PUSH3',   finish:'white', cat:'panel', proto:'fut089', altProtos:['fut020'], zones:1, dimensionsMm:'86×86×14.5', stencilCapable:true, stencilSupport:'full', name:'PUSH3 1-Gang Dimmer',   sub:'1-Gang Push Paddle (CR2032 · 6× Link)',  layout:'push3'},
    {id:'PUSH3-2', base:'PUSH3-2', finish:'white', cat:'panel', proto:'fut089', altProtos:['fut020'], zones:2, dimensionsMm:'86×86×14.5', stencilCapable:false, stencilSupport:'none', name:'PUSH3-2 2-Gang Dimmer', sub:'2-Gang Push Paddles (CR2032 · 6× Link)', layout:'push3_2'},
    {id:'PUSH1',   base:'PUSH1',   finish:'white', cat:'panel', proto:'fut089', altProtos:['rgb_cct'], zones:1, inWallModule:true, deviceRole:'remote_transmitter', dimensionsMm:'49×49×25mm', stencilCapable:false, stencilSupport:'none', name:'PUSH1 AC Push Module',     sub:'AC 100–240V · 49×49×25mm · S1 Bri · S2 CCT · S3 Color', layout:'push_mod', ac:true, ch:1},
    {id:'PUSH1-3', base:'PUSH1-3', finish:'white', cat:'panel', proto:'fut089', altProtos:['fut020'],  zones:3, inWallModule:true, deviceRole:'remote_transmitter', dimensionsMm:'49×49×25mm', stencilCapable:false, stencilSupport:'none', name:'PUSH1-3 AC 3-Zone Module', sub:'AC 100–240V · 49×49×25mm · Z1 · Z2 · Z3 ON/OFF+Bri', layout:'push_mod', ac:true, ch:3},
    {id:'PUSH2',   base:'PUSH2',   finish:'white', cat:'panel', proto:'fut089', altProtos:['rgb_cct'], zones:1, inWallModule:true, deviceRole:'remote_transmitter', dimensionsMm:'39×31×11mm', stencilCapable:false, stencilSupport:'none', name:'PUSH2 CR2032 Push Module', sub:'CR2032 3V · 39×31×11mm · S1 Bri · S2 CCT · S3 Color', layout:'push_mod', ac:false, ch:1},
    {id:'PUSH2-3', base:'PUSH2-3', finish:'white', cat:'panel', proto:'fut089', altProtos:['fut020'],  zones:3, inWallModule:true, deviceRole:'remote_transmitter', dimensionsMm:'39×31×11mm', stencilCapable:false, stencilSupport:'none', name:'PUSH2-3 CR2032 3-Zone',    sub:'CR2032 3V · 39×31×11mm · Z1 · Z2 · Z3 ON/OFF+Bri', layout:'push_mod', ac:false, ch:3},

    // ================= 2. 2.4G RGB+CCT REMOTES =================
    {id:'FUT100',   base:'FUT100',   finish:'white', cat:'rgbcct', proto:'fut089', altProtos:['fut100'],  zones:100, stencilCapable:false, name:'FUT100 100-Zone LCD',   sub:'LCD + 3 Sliders + Dual-Bank', layout:'fut100'},
    {id:'FUT089',   base:'FUT089',   finish:'white', cat:'rgbcct', proto:'fut089',  zones:8,   pcbFamily:'fut089_rgbcct_8z', stencilCapable:false, transmittingZoneRockers:true, name:'FUT089 (White)',        sub:'8-Zone RGB+CCT Handheld',     layout:'fut089', sixZone:false},
    {id:'FUT089-B', base:'FUT089',   finish:'black', cat:'rgbcct', proto:'fut089',  zones:8,   pcbFamily:'fut089_rgbcct_8z', stencilCapable:false, transmittingZoneRockers:true, name:'FUT089-B (Black)',      sub:'8-Zone RGB+CCT Handheld',     layout:'fut089', sixZone:false},
    {id:'FUT089S',  base:'FUT089S',  finish:'white', cat:'rgbcct', proto:'fut089',  zones:6,   sceneCount:4, sixZone:true, dimensionsMm:'47×153×19mm', stencilCapable:false, stencilSupport:'none', transmittingZoneRockers:true, name:'FUT089S 6-Zone + 4 Scenes', sub:'6-Zone (1..6) + 4 Scene Buttons (1␣..4␣)', layout:'fut089s'},
    {id:'FUT092',   base:'FUT092',   finish:'white', cat:'rgbcct', proto:'fut089',  altProtos:['rgb_cct'], zones:4, pcbFamily:'fut092_rgbcct_4z', stencilCapable:false, transmittingZoneRockers:true, noWhiteBtn:true, separateCctSatSliders:true, name:'FUT092 (White/Lime)',   sub:'4-Zone RGB+CCT Pebble (Separate CCT & Sat)', layout:'fut092'},
    {id:'FUT092-B', base:'FUT092',   finish:'black', cat:'rgbcct', proto:'fut089',  altProtos:['rgb_cct'], zones:4, pcbFamily:'fut092_rgbcct_4z', stencilCapable:false, transmittingZoneRockers:true, noWhiteBtn:true, separateCctSatSliders:true, name:'FUT092-B (Black)',      sub:'4-Zone RGB+CCT Pebble (Separate CCT & Sat)', layout:'fut092'},
    {id:'FUT088',   base:'FUT088',   finish:'white', cat:'rgbcct', proto:'fut089', altProtos:['rgb_cct'], zones:1,   stencilCapable:false, singleZoneFixed:true, name:'FUT088 Full-Touch',     sub:'1-Zone RGB+CCT 3x3 Yellow',   layout:'fut088'},
    {id:'FUT096',   base:'FUT096',   finish:'white', cat:'rgbcct', proto:'rgbw',    zones:4,   pcbFamily:'fut095_096_rgbw_4z', stencilCapable:false, transmittingZoneRockers:true, noCct:true, noWhiteBtn:true, whiteSpeedSaturation:true, name:'FUT096 (White/Yellow)', sub:'4-Zone Touch RGBW Pebble',    layout:'fut_pebble', kind:'fut096'},
    {id:'FUT096-B', base:'FUT096',   finish:'black', cat:'rgbcct', proto:'rgbw',    zones:4,   pcbFamily:'fut095_096_rgbw_4z', stencilCapable:false, transmittingZoneRockers:true, noCct:true, noWhiteBtn:true, whiteSpeedSaturation:true, name:'FUT096-B (Black)',      sub:'4-Zone Touch RGBW Pebble',    layout:'fut_pebble', kind:'fut096'},
    {id:'FUT095',   base:'FUT095',   finish:'white', cat:'rgbcct', proto:'rgbw',    zones:4,   pcbFamily:'fut095_096_rgbw_4z', stencilCapable:false, transmittingZoneRockers:true, noCct:true, noWhiteBtn:true, whiteSpeedSaturation:true, name:'FUT095 Button RGBW',    sub:'4-Zone Black-Key RGBW',       layout:'fut_pebble', kind:'fut095'},
    {id:'C8',       base:'C8',       finish:'black', cat:'rgbcct', proto:'fut089',  zones:8,   stencilCapable:false, name:'C8 8-Zone Matte Black', sub:'8-Zone RGB+CCT Modern',       layout:'c_wheel', zones:8},
    {id:'C5',       base:'C5',       finish:'black', cat:'rgbcct', proto:'fut089', altProtos:['rgb_cct'], companionHexXor:0x0080, zones:4,   stencilCapable:false, name:'C5 4-Zone Matte Black', sub:'4-Zone RGB+CCT Modern',       layout:'c_wheel', zones:4},
    {id:'C4',       base:'C4',       finish:'black', cat:'rgbcct', proto:'fut089', altProtos:['rgb_cct'], zones:1,   stencilCapable:false, name:'C4 Slot RGB+CCT',       sub:'1-Zone Vertical Touch Bar',   layout:'c_slot',  kind:'rgb'},
    {id:'K6',       base:'K6',       finish:'black', cat:'rgbcct', proto:'fut089', altProtos:['rgb_cct'], zones:1,   stencilCapable:false, stencilSupport:'none', rotaryWheel:true, noRingSliceStencil:true, dimensionsMm:'Ø69×23mm', name:'K6 RGB+CCT LED Knob Remote', sub:'Ø69mm Silver Rotary Ring · 12h Orange LED', layout:'k6', kind:'k6', mount:'puck', w:69, h:69},
    {id:'Y3',       base:'Y3',       finish:'black', cat:'rgbcct', proto:'fut089', altProtos:['rgb_cct'], companionHexXor:0x0080, zones:3,   stencilCapable:true, stencilSupport:'full', name:'Y3 Desk RGB+CCT',       sub:'3-Zone Vertical Stand Remote',layout:'y_desk',  kind:'y3'},
    {id:'S2-W',     base:'S2',       finish:'white', cat:'rgbcct', proto:'fut089', altProtos:['rgb_cct'], zones:1,   pcbFamily:'s2_touch_ring_1z', stencilCapable:true, stencilSupport:'partial', partialStencilZones:{cutouts:['touch_ring','mode_keys'],printable:['bezel_collar','top_header','bottom_skirt'],regions:['Wall-Dock Outer Bezel Collar']}, name:'S2-W Rainbow Touch-Ring', sub:'1-Zone RGB+CCT Capacitive Touch-Ring', layout:'s_puck', kind:'s2', multi:false},
    {id:'S2-B',     base:'S2',       finish:'black', cat:'rgbcct', proto:'fut089', altProtos:['rgb_cct'], zones:1,   pcbFamily:'s2_touch_ring_1z', stencilCapable:true, stencilSupport:'partial', partialStencilZones:{cutouts:['touch_ring','mode_keys'],printable:['bezel_collar','top_header','bottom_skirt'],regions:['Wall-Dock Outer Bezel Collar']}, name:'S2-B Rainbow (Black)',    sub:'1-Zone RGB+CCT Capacitive Touch-Ring', layout:'s_puck', kind:'s2', multi:false},
    {id:'S2W+',     base:'S2W+',     finish:'white', cat:'rgbcct', proto:'fut089', altProtos:['rgb_cct'], zones:4,   stencilCapable:false, name:'S2W+ 4-Zone Touch-Ring', sub:'4-Zone RGB+CCT Capacitive Touch-Ring', layout:'s_puck', kind:'s2', multi:true},

    // ================= 3. CCT & BRIGHTNESS REMOTES =================
    {id:'FUT094',   base:'FUT094',   finish:'white', cat:'cct', proto:'fut089', altProtos:['fut091'], zones:4, stencilCapable:false, transmittingZoneRockers:true, name:'FUT094 4-Zone CCT',       sub:'CCT Arc + S1..S3 Pebble',     layout:'fut_pebble', kind:'fut094'},
    {id:'FUT007',   base:'FUT007',   finish:'white', cat:'cct', proto:'cct',    zones:4, pcbFamily:'fut007_dpad_cct_4z', stencilCapable:false, transmittingZoneRockers:true, noCenterBtn:true, name:'FUT007 4-Dot CCT (White)', sub:'4-Zone 4-Way D-Pad (No Center Button)', layout:'fut_classic', kind:'fut007'},
    {id:'FUT007-B', base:'FUT007',   finish:'black', cat:'cct', proto:'cct',    zones:4, pcbFamily:'fut007_dpad_cct_4z', stencilCapable:false, transmittingZoneRockers:true, noCenterBtn:true, name:'FUT007-B 4-Dot CCT (Black)', sub:'4-Zone 4-Way D-Pad (No Center Button)', layout:'fut_classic', kind:'fut007'},
    {id:'FUT006',   base:'FUT006',   finish:'white', cat:'cct', proto:'cct',    zones:4, pcbFamily:'fut006_wheel_cct_4z', stencilCapable:false, transmittingZoneRockers:true, hasWheelModeBtn:true, name:'FUT006 Wheel CCT',        sub:'4-Zone Wheel + Center Mode Button (3s Revert)', layout:'fut_classic', kind:'fut006'},
    {id:'FUT087',   base:'FUT087',   finish:'white', cat:'cct', proto:'fut089', altProtos:['fut020'], zones:1, pcbFamily:'fut087_dim_1z', stencilCapable:false, name:'FUT087 Dimmer (White)',   sub:'Touch Dimming Puck',          layout:'fut087'},
    {id:'FUT087-B', base:'FUT087',   finish:'black', cat:'cct', proto:'fut089', altProtos:['fut020'], zones:1, pcbFamily:'fut087_dim_1z', stencilCapable:false, name:'FUT087-B Dimmer (Black)', sub:'Touch Dimming Puck',          layout:'fut087'},
    {id:'S1-W',     base:'S1',       finish:'white', cat:'cct', proto:'fut089', altProtos:['fut091'], zones:1, pcbFamily:'s1_puck_1z', stencilCapable:true, stencilSupport:'partial', partialStencilZones:{cutouts:['touch_ring','mode_keys'],printable:['bezel_collar','top_header','bottom_skirt'],regions:['Wall-Dock Outer Bezel Collar']}, name:'S1-W Sunrise (White)',    sub:'1-Zone CCT Capacitive Touch-Ring', layout:'s_puck', kind:'s1', multi:false},
    {id:'S1-B',     base:'S1',       finish:'black', cat:'cct', proto:'fut089', altProtos:['fut091'], zones:1, pcbFamily:'s1_puck_1z', stencilCapable:true, stencilSupport:'partial', partialStencilZones:{cutouts:['touch_ring','mode_keys'],printable:['bezel_collar','top_header','bottom_skirt'],regions:['Wall-Dock Outer Bezel Collar']}, name:'S1-B Sunrise (Black)',    sub:'1-Zone CCT Capacitive Touch-Ring', layout:'s_puck', kind:'s1', multi:false},
    {id:'S1W+',     base:'S1W+',     finish:'white', cat:'cct', proto:'fut089', altProtos:['fut091'], zones:4, stencilCapable:false, name:'S1W+ 4-Zone Sunrise',     sub:'4-Zone CCT Capacitive Touch-Ring', layout:'s_puck', kind:'s1', multi:true},
    {id:'C1',       base:'C1',       finish:'black', cat:'cct', proto:'fut089', altProtos:['fut091','cct'], companionHexXor:0x0080, zones:4, stencilCapable:false, name:'C1 4-Zone Diamond CCT',   sub:'5-Diamond Pad + 4 Bars (Dual-Proto S1)', layout:'c1'},
    {id:'C2',       base:'C2',       finish:'black', cat:'cct', proto:'fut089', altProtos:['fut020'], dimensionsMm:'37×138mm', zones:4, stencilCapable:false, stencilSupport:'none', name:'C2 4-Zone Timer Remote',  sub:'Smart Switch/Plug · 5-Diamond 0.5h–8h Timer', layout:'c2'},
    {id:'C12',      base:'C12',      finish:'black', cat:'cct', proto:'fut089', altProtos:['fut091'], zones:4, stencilCapable:false, name:'C12 Scroll-Wheel LED',    sub:'100% Display + Thumb Wheel',  layout:'c12'},
    {id:'C3',       base:'C3',       finish:'black', cat:'cct', proto:'fut089', altProtos:['fut091'], zones:1, stencilCapable:false, name:'C3 Slot CCT Remote',      sub:'1-Zone Vertical CCT Slot',    layout:'c_slot', kind:'cct'},
    {id:'C3P',      base:'C3P',      finish:'black', cat:'cct', proto:'fut089', altProtos:['fut020'], zones:1, stencilCapable:false, name:'C3P Slot Dimmer',         sub:'1-Zone 12-Dot Dimmer Slot',   layout:'c_slot', kind:'dim'},
    {id:'K5',       base:'K5',       finish:'black', cat:'cct', proto:'fut089', altProtos:['fut091'], zones:4, masterMapsToZone1:true, stencilCapable:false, stencilSupport:'none', rotaryWheel:true, dimensionsMm:'Ø69×23mm', name:'K5 CCT LED Knob Remote',  sub:'Ø69mm Silver Rotary Ring · 4-Scene/4-Zone + 12h Orange LED', layout:'k5', kind:'k5', mount:'puck', w:69, h:69},
    {id:'K0S',      base:'K0S',      finish:'black', cat:'cct', proto:'fut089', altProtos:['fut091'], zones:4, dimensionsMm:'86×86×14', stencilCapable:true, stencilSupport:'partial', partialStencilZones:{cutouts:['knob_center'],printable:['zone_1','zone_2','zone_3','zone_4','bezel_collar'],regions:['4 Corner Zone Quadrants & Outer Collar']}, name:'K0S 4-Zone CCT Rotating Remote',   sub:'4-Zone Rotary Panel (1..4 + Center Dim/CCT Knob)', layout:'k0', zonesMode:true},
    {id:'K0S-B',    base:'K0S',      finish:'black', cat:'cct', proto:'fut089', altProtos:['fut091'], zones:4, dimensionsMm:'86×86×14', stencilCapable:true, stencilSupport:'partial', partialStencilZones:{cutouts:['knob_center'],printable:['zone_1','zone_2','zone_3','zone_4','bezel_collar'],regions:['4 Corner Zone Quadrants & Outer Collar']}, name:'K0S-B 4-Zone CCT Rotating Remote (Black)', sub:'4-Zone Rotary Panel (1..4 + Center Dim/CCT Knob)', layout:'k0', zonesMode:true},
    {id:'K0',       base:'K0',       finish:'black', cat:'cct', proto:'fut089', altProtos:['fut091','cct'], zones:1, sceneCount:4, zoneMode:'1z_multi_scene', rfCertified:true, dimensionsMm:'86×86×14', stencilCapable:true, stencilSupport:'partial', partialStencilZones:{cutouts:['knob_center','status_led'],printable:['scene_1','scene_2','scene_3','scene_4','bezel_collar'],regions:['4 Corner Scene Quadrants & Outer Collar']}, name:'K0 4-Scene Rotary Panel (CCT)', sub:'4-Scene Rotary Panel (1..4 + Dim/CCT Knob)', layout:'k0', zonesMode:false},
    {id:'K0-B',     base:'K0',       finish:'black', cat:'cct', proto:'fut089', altProtos:['fut091','cct'], zones:1, sceneCount:4, zoneMode:'1z_multi_scene', dimensionsMm:'86×86×14', stencilCapable:true, stencilSupport:'partial', partialStencilZones:{cutouts:['knob_center','status_led'],printable:['scene_1','scene_2','scene_3','scene_4','bezel_collar'],regions:['4 Corner Scene Quadrants & Outer Collar']}, name:'K0-B 4-Scene Rotary Panel (Black)', sub:'4-Scene Rotary Panel (1..4 + Dim/CCT Knob)', layout:'k0', zonesMode:false},
    {id:'K3',       base:'K3',       finish:'black', cat:'cct', proto:'fut089', altProtos:['fut020','fut091'], zones:1, pcbFamily:'k3_wheel_1z', dimensionsMm:'Ø64×20mm', stencilCapable:false, stencilSupport:'none', name:'K3 Rotating Wheel (Compact)', sub:'Compact Ridged Wheel Dimmer (CCT)', layout:'k3', square:false},
    {id:'K3S',      base:'K3S',      finish:'black', cat:'cct', proto:'fut089', altProtos:['fut020','fut091'], zones:1, noCct:true, pcbFamily:'k3_wheel_1z', dimensionsMm:'Ø64×20mm', stencilCapable:false, stencilSupport:'none', name:'K3S Round Wheel Puck',        sub:'Round Ridged Wheel Dimmer (Bri Only)',   layout:'k3', square:false},
    {id:'K3P',      base:'K3P',      finish:'black', cat:'cct', proto:'fut089', altProtos:['fut020','fut091'], zones:1, pcbFamily:'k3_wheel_1z', dimensionsMm:'86×86×23mm', stencilCapable:true, stencilSupport:'partial', partialStencilZones:{cutouts:['wheel_center','knob_center'],printable:['panel_collar','top_header','bottom_skirt'],regions:['86×86mm Wall-Panel Surround Collar']}, name:'K3P Wheel Panel (86×86mm)',   sub:'86×86mm Rotating Wheel Wall Panel', layout:'k3', square:true},
    {id:'K2',       base:'K2',       finish:'white', cat:'cct', proto:'fut089', altProtos:['cct','fut091'], zones:1, pcbFamily:'k2_ring5_1z', noRgb:true, noWhiteBtn:true, dimensionsMm:'Ø60×15mm', stencilCapable:false, stencilSupport:'none', name:'K2 Mini Puck (White)',        sub:'Compact Round 5-Button CCT Puck',   layout:'k2', plate:false},
    {id:'K2-B',     base:'K2',       finish:'black', cat:'cct', proto:'fut089', altProtos:['cct','fut091'], zones:1, pcbFamily:'k2_ring5_1z', noRgb:true, noWhiteBtn:true, dimensionsMm:'Ø60×15mm', stencilCapable:false, stencilSupport:'none', name:'K2-B Mini Puck (Black)',      sub:'Compact Round 5-Button CCT Puck',   layout:'k2', plate:false},
    {id:'K2S',      base:'K2S',      finish:'white', cat:'cct', proto:'fut089', altProtos:['cct','fut091'], zones:1, pcbFamily:'k2_ring5_1z', noRgb:true, noWhiteBtn:true, dimensionsMm:'86×86×19.5mm', stencilCapable:true, stencilSupport:'partial', partialStencilZones:{cutouts:['btn_power','ring_bri_up','ring_bri_down','ring_cct_plus','ring_cct_minus'],printable:['bezel_collar','top_header','bottom_skirt'],regions:['86×86mm Square Magnetic Wall Cradle']}, name:'K2S Wall Cradle (White)',     sub:'86×86mm Cradle 5-Button CCT',       layout:'k2', plate:true},
    {id:'K2S-B',    base:'K2S',      finish:'black', cat:'cct', proto:'fut089', altProtos:['cct','fut091'], zones:1, pcbFamily:'k2_ring5_1z', noRgb:true, noWhiteBtn:true, dimensionsMm:'86×86×19.5mm', stencilCapable:true, stencilSupport:'partial', partialStencilZones:{cutouts:['btn_power','ring_bri_up','ring_bri_down','ring_cct_plus','ring_cct_minus'],printable:['bezel_collar','top_header','bottom_skirt'],regions:['86×86mm Square Magnetic Wall Cradle']}, name:'K2S-B Wall Cradle (Black)',   sub:'86×86mm Cradle 5-Button CCT',       layout:'k2', plate:true},
    {id:'K1',       base:'K1',       finish:'white', cat:'cct', proto:'fut089', altProtos:['fut091'], zones:1, stencilCapable:true, stencilSupport:'partial', partialStencilZones:{cutouts:['center_knob','btn_center'],printable:['bezel_collar','top_header','bottom_skirt'],regions:['Wall-Dock Outer Bezel Collar']}, name:'K1 Minimalist Knob',      sub:'Square Push-Rotary Panel',    layout:'k1'},
    {id:'Y2',       base:'Y2',       finish:'black', cat:'cct', proto:'fut089', altProtos:['fut091'], zones:3, stencilCapable:true, stencilSupport:'full', name:'Y2 Desk CCT Remote',      sub:'3-Zone Dual-Bar Stand',       layout:'y_desk', kind:'y2'},
    {id:'Y1',       base:'Y1',       finish:'black', cat:'cct', proto:'fut089', altProtos:['cct'],    zones:3, stencilCapable:true, stencilSupport:'full', name:'Y1 Desk Brightness',      sub:'3-Zone Single-Bar Stand',     layout:'y_desk', kind:'y1'}
  ];

  const EXCLUDED_SPI_MODELS = { /* Out-of-scope SPI pixel remotes hidden from pickers (Wave 18B) */
    'B6': {id:'B6',    base:'B6',    finish:'white', cat:'panel', proto:'fut089',  zones:1, dimensionsMm:'86×86×15', stencilCapable:true, stencilSupport:'full', name:'B6 SPI Glass Panel',       sub:'SPI Pixel Panel · 4 Sliders + S1..S3', layout:'b6'},
    'C6': {id:'C6',       base:'C6',       finish:'black', cat:'rgbcct', proto:'fut089',  zones:1,   stencilCapable:false, stencilSupport:'none', name:'C6 SPI Pixel Remote',   sub:'SPI Pixel · 4 Sliders + Scene', layout:'c_spi', kind:'c6'},
    'C9': {id:'C9',       base:'C9',       finish:'black', cat:'rgbcct', proto:'fut089',  zones:1,   stencilCapable:false, stencilSupport:'none', name:'C9 SPI 8-Scene Remote', sub:'SPI Pixel · Music + Scene 1..8', layout:'c_spi', kind:'c9'},
    'C10': {id:'C10',      base:'C10',      finish:'black', cat:'rgbcct', proto:'fut089',  zones:4,   stencilCapable:false, stencilSupport:'none', name:'C10 SPI 4-Zone Remote', sub:'SPI Pixel · Music + 4 Zones',   layout:'c_spi', kind:'c10'}
  };

  function pal(finish){
    const b = finish === 'black';
    return {
      b,
      body:   b ? '#181d27' : '#f8fafc',
      bezel:  '#64748b',
      spec:   b ? '#94a3b8' : '#cbd5e1',
      glass:  b ? '#151922' : '#f1f5f9',
      key:    b ? '#242c3d' : '#ffffff',
      keyStr: b ? '#8b9bb4' : '#64748b',
      txt:    b ? '#f1f5f9' : '#0f172a',
      mut:    b ? '#cbd5e1' : '#475569',
      slot:   b ? '#0f131a' : '#cbd5e1'
    };
  }
  function topSpec(x, y, w, p){
    return `<line x1="${x}" y1="${y}" x2="${x+w}" y2="${y}" stroke="${p.spec}" stroke-width="1" opacity="${p.b?'0.55':'0.4'}" pointer-events="none"/>`;
  }

  function sharedDefs(u){
    return `<defs>
      <linearGradient id="cct_${u}" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#facc15"/><stop offset="52%" stop-color="#fef9c3"/><stop offset="100%" stop-color="#38bdf8"/></linearGradient>
      <linearGradient id="vcct_${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#38bdf8"/><stop offset="50%" stop-color="#f8fafc"/><stop offset="100%" stop-color="#facc15"/></linearGradient>
      <linearGradient id="vrgb_${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ef4444"/><stop offset="25%" stop-color="#3b82f6"/><stop offset="55%" stop-color="#22c55e"/><stop offset="80%" stop-color="#eab308"/><stop offset="100%" stop-color="#ef4444"/></linearGradient>
      <linearGradient id="hrgb_${u}" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#ef4444"/><stop offset="20%" stop-color="#eab308"/><stop offset="42%" stop-color="#22c55e"/><stop offset="65%" stop-color="#06b6d4"/><stop offset="84%" stop-color="#2563eb"/><stop offset="100%" stop-color="#dc2626"/></linearGradient>
      <linearGradient id="dual_top_${u}" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#facc15"/><stop offset="55%" stop-color="#f8fafc"/><stop offset="100%" stop-color="#7dd3fc"/></linearGradient>
      <linearGradient id="dual_bot_${u}" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#b91c1c"/><stop offset="50%" stop-color="#ef4444"/><stop offset="100%" stop-color="#fee2e2"/></linearGradient>
      <linearGradient id="hsatfade_${u}" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#ffffff" stop-opacity="0"/><stop offset="46%" stop-color="#ffffff" stop-opacity="0.18"/><stop offset="62%" stop-color="#ffffff" stop-opacity="0.92"/><stop offset="100%" stop-color="#fef08a" stop-opacity="0.98"/></linearGradient>
      <linearGradient id="vsat_rgb_${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#e0f2fe"/><stop offset="18%" stop-color="#0284c7"/><stop offset="42%" stop-color="#16a34a"/><stop offset="68%" stop-color="#eab308"/><stop offset="88%" stop-color="#dc2626"/><stop offset="100%" stop-color="#7f1d1d"/></linearGradient>
    <radialGradient id="b8led_${u}" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#ef4444" stop-opacity="0.72"/>
        <stop offset="65%" stop-color="#ef4444" stop-opacity="0.32"/>
        <stop offset="100%" stop-color="#ef4444" stop-opacity="0"/>
      </radialGradient>
    </defs>`;
  }

  // Segmented horizontal bar (used on B1..B4, T1..T4, U1..U3, M4)
  function segBarH(x, y, w, h, n, mode, act){
    const step = w / n, bw = Math.max(1.8, step * 0.62);
    const rCols = ['#dc2626','#be185d','#3730a3','#312e81','#4338ca','#1d4ed8','#0284c7','#0891b2','#0d9488','#16a34a','#65a30d','#ca8a04','#eab308','#f59e0b','#ea580c','#dc2626'];
    let out = `<g class="mbx-hit" data-act="${act}" data-bar-mode="${mode}" style="cursor:pointer">`;
    for(let i=0; i<n; i++){
      const t = i / (n - 1);
      let c = '#64748b';
      if(mode === 'rgb') c = rCols[Math.floor(t * (rCols.length - 1))];
      else if(mode === 'cct') {
        if (t < 0.5) {
          const f = t * 2;
          c = `rgb(${Math.round(245 + (254 - 245) * f)},${Math.round(158 + (243 - 158) * f)},${Math.round(11 + (199 - 11) * f)})`;
        } else {
          const f = (t - 0.5) * 2;
          c = `rgb(${Math.round(254 + (56 - 254) * f)},${Math.round(243 + (189 - 243) * f)},${Math.round(199 + (248 - 199) * f)})`;
        }
      }
      else if(mode === 'sat') c = `rgb(239,${Math.round(35+t*185)},${Math.round(35+t*190)})`;
      else { const v = Math.round(38 + t * 195); c = `rgb(${v},${v},${v})`; }
      out += `<rect x="${(x + i*step).toFixed(1)}" y="${y}" width="${bw.toFixed(1)}" height="${h}" fill="${c}"/>`;
    }
    return out + `</g>`;
  }

  // Ultra-smooth 120-step continuous color wheel matching real MiBoxer glass orientation (Royal Blue 12h, Cyan/Green 3h, Yellow 6h, Red 7:30, Violet 10h)
  function colorRing(cx, cy, r, sw, extraAttrs){
    const stops = [
      [0,   [30, 58, 138]],   // 12:00 Deep Royal Blue
      [35,  [2, 132, 199]],   // 1:10  Cerulean Blue
      [68,  [6, 182, 212]],   // 2:15  Cyan
      [105, [16, 185, 129]],  // 3:30  Emerald
      [135, [34, 197, 94]],   // 4:30  Green
      [162, [132, 204, 22]],  // 5:25  Lime
      [182, [250, 204, 21]],  // 6:00  Pure Yellow
      [206, [249, 115, 22]],  // 6:50  Orange
      [232, [239, 68, 68]],   // 7:45  Vivid Red
      [265, [219, 39, 119]],  // 8:50  Magenta / Rose
      [305, [126, 34, 206]],  // 10:10 Purple
      [335, [67, 56, 202]],   // 11:10 Indigo
      [360, [30, 58, 138]]    // 12:00 Wrap
    ];
    const sampleRgb = (deg) => {
      for (let i = 0; i < stops.length - 1; i++) {
        const [d0, c0] = stops[i], [d1, c1] = stops[i + 1];
        if (deg >= d0 && deg <= d1) {
          const t = (deg - d0) / Math.max(0.001, d1 - d0);
          return `rgb(${Math.round(c0[0]+(c1[0]-c0[0])*t)},${Math.round(c0[1]+(c1[1]-c0[1])*t)},${Math.round(c0[2]+(c1[2]-c0[2])*t)})`;
        }
      }
      return 'rgb(30,58,138)';
    };
    const n = 120, step = 360 / n;
    const rIn = Math.max(4, r - sw / 2), rOut = r + sw / 2;
    let wedges = '<g pointer-events="none">';
    for (let i = 0; i < n; i++) {
      const a0 = i * step, a1 = (i + 1) * step + 0.55;
      wedges += `<path d="${ringWedgePath(cx, cy, rIn, rOut, a0, a1)}" fill="${sampleRgb(a0 + step * 0.5)}"/>`;
    }
    wedges += '</g>';
    const hitAttrs = extraAttrs || 'data-act="hue" data-val="0"';
    wedges += `<circle class="mbx-hit" ${hitAttrs} data-color-wheel="1" data-wheel-cx="${cx}" data-wheel-cy="${cy}" data-wheel-r="${r}" data-wheel-dir="-1" data-wheel-angle-offset="232" data-rin="${rIn.toFixed(1)}" data-rout="${rOut.toFixed(1)}" cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="rgba(0,0,0,0.001)" stroke-width="${sw}" pointer-events="stroke" style="cursor:pointer"/>`;
    return wedges;
  }

  // Blue brightness pill with graduated dots + sun icon (B8, B0, FUT089, FUT100, FUT088, FUT092)
  function blueBriPillH(x, y, w, h){
    let dots = '';
    for(let i=0; i<8; i++){
      const r = 0.8 + i*0.22;
      dots += `<circle cx="${(x + 12 + i*((w-30)/7)).toFixed(1)}" cy="${y + h/2}" r="${r.toFixed(2)}" fill="#fff"/>`;
    }
    return `<g class="mbx-hit" data-act="brightness" data-val="85" style="cursor:pointer">
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h/2}" fill="#0ea5e9"/>
      ${dots}
      <text x="${x + w - 9}" y="${y + h/2 + 3.2}" text-anchor="middle" fill="#fff" font-size="9">☀</text>
    </g>`;
  }

  function vSatPill2D(x, y, w, h, u, strokeCol, isDualMode){
    const cid = `vsat_${u}_${Math.round(x)}_${Math.round(y)}`;
    const satGradId = `vsat_live_${u}_${Math.round(x)}_${Math.round(y)}`;
    if (isDualMode) {
      return `<g class="mbx-hit" data-act="kelvin" data-dual-slider="1" data-dual-orient="v" data-val="50" style="cursor:pointer">
        <defs>
          <linearGradient id="${satGradId}" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stop-color="#ffffff"/>
            <stop offset="48%" data-sat-mid="1" stop-color="#f472b6"/>
            <stop offset="100%" data-sat-vivid="1" stop-color="#ec4899"/>
          </linearGradient>
        </defs>
        <clipPath id="${cid}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${w/2}"/></clipPath>
        <g clip-path="url(#${cid})">
          <g data-dual-vis="white">
            <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#vcct_${u})"/>
          </g>
          <g data-dual-vis="color" style="display:none">
            <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${satGradId})"/>
          </g>
        </g>
        <rect data-dual-border="1" x="${x}" y="${y}" width="${w}" height="${h}" rx="${w/2}" fill="none" stroke="${strokeCol}" stroke-width="1.2"/>
      </g>`;
    }
    return `<g class="mbx-hit" data-act="saturation" data-val="50" style="cursor:pointer">
      <clipPath id="${cid}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${w/2}"/></clipPath>
      <g clip-path="url(#${cid})">
        <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#vsat_rgb_${u})"/>
        <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#hsatfade_${u})"/>
      </g>
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${w/2}" fill="none" stroke="${strokeCol}" stroke-width="1.2"/>
    </g>`;
  }

  function crescentKey(cx, cy, w, h, dip, fill, str, act, innerSvg, zoneAttr){
    // Upward-smiling crescent button matching FUT092_EN_V1.0.pdf
    const xL = cx - w/2, xR = cx + w/2;
    const d = `M ${xL} ${cy - h*0.35} Q ${cx} ${cy - h*0.35 + dip} ${xR} ${cy - h*0.35} C ${xR + 1.5} ${cy + h*0.25}, ${cx + w*0.28} ${cy + h*0.68}, ${cx} ${cy + h*0.68} C ${cx - w*0.28} ${cy + h*0.68}, ${xL - 1.5} ${cy + h*0.25}, ${xL} ${cy - h*0.35} Z`;
    return `<g class="mbx-hit" data-act="${act}" ${zoneAttr!==undefined?`data-zone="${zoneAttr}"`:''} style="cursor:pointer">
      <path d="${d}" fill="${fill}" stroke="${str}" stroke-width="1.4" stroke-linejoin="round"/>
      ${innerSvg}
    </g>`;
  }

  function sceneSlotPair(x, y, w, h, n1, n2, p, tc){
    const c = tc || (p && p.b ? '#38bdf8' : '#0369a1');
    const hw = w / 2;
    const tray = (tx, num) => `
      <path d="M ${tx-5.5} ${y+h-5.8} L ${tx-5.5} ${y+h-3.2} L ${tx+5.5} ${y+h-3.2} L ${tx+5.5} ${y+h-5.8}" fill="none" stroke="${c}" stroke-width="1.15" pointer-events="none"/>
      <text x="${tx}" y="${y+h-5}" text-anchor="middle" fill="${c}" font-size="6.4" font-weight="800" pointer-events="none">${num}</text>`;
    const rightHit = n2 === 'M'
      ? `<g class="mbx-hit" data-pad-key="mode" data-act="mode" data-label="Dynamic Mode (M)" style="cursor:pointer"><title>Dynamic Mode (M)</title><rect x="${x+hw}" y="${y}" width="${hw}" height="${h}" fill="transparent"/></g>`
      : `<g class="mbx-hit" data-pad-key="scene_${n2}" data-act="scene_${n2}" data-scene="${n2}" data-label="Scene ${n2}" style="cursor:pointer"><title>Scene ${n2} — Short: Activate · Hold 3s: Save</title><rect x="${x+hw}" y="${y}" width="${hw}" height="${h}" fill="transparent"/></g>`;
    return `<g>
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2.5" fill="${p.key}" stroke="${p.keyStr}" stroke-width="1.4" pointer-events="none"/>
      <line x1="${x+hw}" y1="${y+2}" x2="${x+hw}" y2="${y+h-2}" stroke="${p.keyStr}" stroke-width="0.9" opacity="0.65" pointer-events="none"/>
      ${tray(x + 9.5, n1)}
      ${n2 === 'M'
        ? `<text x="${x + w - 9.5}" y="${y + h/2 + 2.5}" text-anchor="middle" fill="${c}" font-size="7" font-weight="800" pointer-events="none">M</text>`
        : tray(x + w - 9.5, n2)}
      <g class="mbx-hit" data-pad-key="scene_${n1}" data-act="scene_${n1}" data-scene="${n1}" data-label="Scene ${n1}" style="cursor:pointer"><title>Scene ${n1} — Short: Activate · Hold 3s: Save</title><rect x="${x}" y="${y}" width="${hw}" height="${h}" fill="transparent"/></g>
      ${rightHit}
    </g>`;
  }

  function blueBriPillV(x, y, w, h){
    let dots = '';
    for(let i=0; i<6; i++){
      const r = 2.1 - i*0.2;
      dots += `<circle cx="${x + w/2}" cy="${(y + 18 + i*((h-36)/5)).toFixed(1)}" r="${r.toFixed(2)}" fill="#fff"/>`;
    }
    return `<g class="mbx-hit" data-act="brightness" data-val="85" style="cursor:pointer">
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${w/2}" fill="#0ea5e9"/>
      <text x="${x + w/2}" y="${y + 11}" text-anchor="middle" fill="#fff" font-size="9">☀</text>
      ${dots}
      <text x="${x + w/2}" y="${y + h - 5}" text-anchor="middle" fill="#fff" font-size="6.5">☀</text>
    </g>`;
  }

  // Dual-layer CCT + RGB/Sat horizontal pill (FUT089, FUT089S, FUT100, FUT088)
  function dualCctSatPillH(x, y, w, h, u){
    const cid = `clip_${u}_${Math.round(x)}_${Math.round(y)}`;
    const satGradId = `hsat_live_${u}_${Math.round(x)}_${Math.round(y)}`;
    return `<g class="mbx-hit" data-act="kelvin" data-dual-slider="1" data-dual-orient="h" data-val="50" style="cursor:pointer">
      <defs>
        <linearGradient id="${satGradId}" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="52%" data-sat-mid="1" stop-color="#f472b6"/>
          <stop offset="100%" data-sat-vivid="1" stop-color="#ec4899"/>
        </linearGradient>
      </defs>
      <clipPath id="${cid}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h/2}"/></clipPath>
      <g clip-path="url(#${cid})">
        <g data-dual-vis="white">
          <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#cct_${u})"/>
        </g>
        <g data-dual-vis="color" style="display:none">
          <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${satGradId})"/>
          
        </g>
      </g>
      <rect data-dual-border="1" x="${x}" y="${y}" width="${w}" height="${h}" rx="${h/2}" fill="none" stroke="#64748b" stroke-width="1.2"/>
    </g>`;
  }

  // Vertical zone rocker [ | / label / O ]
  function vZoneRocker(x, y, w, h, z, label, hi, p, fillOverride, txtOverride){
    const fill = fillOverride || p.key;
    const tc   = txtOverride || p.txt;
    const str  = hi ? '#0ea5e9' : p.keyStr;
    return `<g>
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${Math.min(6, w/2)}" fill="${fill}" stroke="${str}" stroke-width="${hi?2:1.45}"/>
      <line class="mbx-hit" data-act="zone_on" data-zone="${z}" x1="${x+w/2}" y1="${y+6}" x2="${x+w/2}" y2="${y+12}" stroke="${tc}" stroke-width="1.7" stroke-linecap="round" style="cursor:pointer"/>
      <text class="mbx-hit" data-act="zone" data-zone="${z}" x="${x+w/2}" y="${y + h/2 + 3}" text-anchor="middle" fill="${hi?'#0ea5e9':tc}" font-size="8.5" font-weight="800" style="cursor:pointer">${label}</text>
      <circle class="mbx-hit" data-act="zone_off" data-zone="${z}" cx="${x+w/2}" cy="${y+h-9}" r="3.4" fill="none" stroke="${tc}" stroke-width="1.35" style="cursor:pointer"/>
      <rect class="mbx-hit" data-act="zone_on" data-zone="${z}" x="${x}" y="${y}" width="${w}" height="${h*0.36}" fill="transparent" style="cursor:pointer"/>
      <rect class="mbx-hit" data-act="zone_off" data-zone="${z}" x="${x}" y="${y+h*0.64}" width="${w}" height="${h*0.36}" fill="transparent" style="cursor:pointer"/>
    </g>`;
  }

  // Horizontal zone rocker [ |   Z   O ] (FUT089, FUT089S, FUT100, C8, C1)
  function hZoneRocker(x, y, w, h, z, label, hi, p){
    return `<g>
      <rect data-zone-frame="${z}" x="${x}" y="${y}" width="${w}" height="${h}" rx="3.2" fill="${p.key}" stroke="${hi?'#0ea5e9':p.keyStr}" stroke-width="${hi?1.9:1.45}"/>
      <line x1="${x+7}" y1="${y+h/2-3.2}" x2="${x+7}" y2="${y+h/2+3.2}" stroke="${p.txt}" stroke-width="1.6" stroke-linecap="round"/>
      <text x="${x+w/2}" y="${y+h/2+3}" text-anchor="middle" fill="${p.txt}" font-size="8" font-weight="800">${label}</text>
      <circle cx="${x+w-8}" cy="${y+h/2}" r="2.8" fill="none" stroke="${p.txt}" stroke-width="1.35"/>
      <rect class="mbx-hit" data-act="zone_on" data-zone="${z}" x="${x}" y="${y}" width="${(w*0.42).toFixed(1)}" height="${h}" fill="transparent" style="cursor:pointer"/>
      <rect class="mbx-hit" data-act="zone" data-zone="${z}" x="${(x+w*0.42).toFixed(1)}" y="${y}" width="${(w*0.16).toFixed(1)}" height="${h}" fill="transparent" style="cursor:pointer"/>
      <rect class="mbx-hit" data-act="zone_off" data-zone="${z}" x="${(x+w*0.58).toFixed(1)}" y="${y}" width="${(w*0.42).toFixed(1)}" height="${h}" fill="transparent" style="cursor:pointer"/>
    </g>`;
  }

  function keyBox(x, y, w, h, lbl, act, p, extra){
    extra = extra || {};
    const rx = extra.rx || 4;
    const fill = extra.fill || p.key;
    const tc = extra.tc || p.txt;
    const fs = extra.fs || 8.5;
    const sub = extra.sub ? `<text x="${x+w/2}" y="${y+h-3.2}" text-anchor="middle" fill="${p.mut}" font-size="5">${extra.sub}</text>` : '';
    const ty = extra.sub ? (y + h/2 + 0.5) : (y + h/2 + fs*0.35);
    return `<g class="mbx-hit" data-act="${act}" ${extra.padKey?`data-pad-key="${extra.padKey}"`:''} ${extra.zone!==undefined?`data-zone="${extra.zone}"`:''} style="cursor:pointer">
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" stroke="${p.keyStr}" stroke-width="1.45"/>
      <text x="${x+w/2}" y="${ty}" text-anchor="middle" fill="${tc}" font-size="${fs}" font-weight="700">${lbl}</text>
      ${sub}
    </g>`;
  }

  function renderModelSvg(modelOrId, opts){
    opts = opts || {};
    const m = (typeof modelOrId === 'string') ? (getModel(modelOrId) || MODELS[0]) : (modelOrId || MODELS[0]);
    const midUp = String(m.id || '').toUpperCase();
    const effFinish = opts.finish || (/-B$/i.test(midUp) ? 'black' : (/-W(\+)?$/i.test(midUp) ? 'white' : (m.finish || 'white')));
    const p = pal(effFinish);
    const az = (typeof opts.activeZone === 'number') ? opts.activeZone : null;
    const u = m.id.replace(/[^a-zA-Z0-9]/g, '') + '_' + (opts.uid || '0');
    const sc = opts.size === 'thumb' ? 0.45 : 1;

    // ---------------- 1. B8 (106x146mm Portrait Glass: Wheel + 2 V-Bars + 5 Rect Keys + 2x5 Circles) ----------------
    if(m.layout === 'b8'){
      let rectRow = '';
      [['ON','on'],['OFF','off'],['S-','mode_speed_down'],['M','mode'],['S+','mode_speed_up']].forEach(([l,a], i) => {
        rectRow += keyBox(21 + i*30.5, 148, 26.5, 18, l, a, p, {rx:3.5, fs:8});
      });
      let circRows = '';
      const r1 = [['All',0],['1',1],['2',2],['3',3],['4',4]];
      const r2 = [['60S',-1],['5',5],['6',6],['7',7],['8',8]];
      [r1, r2].forEach((row, ri) => {
        row.forEach(([lbl, z], ci) => {
          const cx = 34 + ci*30.5, cy = 186 + ri*31;
          const hi = z >= 0 && az === z;
          const act = z === -1 ? 'night_mode' : 'zone';
          circRows += `<g class="mbx-hit" data-act="${act}" ${z>=0?`data-zone="${z}"`:''} style="cursor:pointer">
            <circle cx="${cx}" cy="${cy}" r="12" fill="${p.key}" stroke="${hi?'#ef4444':p.keyStr}" stroke-width="${hi?1.8:1.5}"/>
            ${hi ? `<circle cx="${cx}" cy="${cy}" r="11" fill="url(#b8led_${u})"/>` : ''}
            <text x="${cx}" y="${z===-1?cy+0.5:cy+3.2}" text-anchor="middle" fill="${p.txt}" font-size="${z===-1?7.5:8.5}" font-weight="${hi?'700':'600'}">${lbl}</text>
            ${z===-1?`<text x="${cx}" y="${cy+6.5}" text-anchor="middle" fill="${p.mut}" font-size="3.8">Delay OFF</text>`:''}
          </g>`;
        });
      });
      return `<svg viewBox="0 0 190 250" width="${Math.round(190*sc)}" height="${Math.round(250*sc)}">
        ${sharedDefs(u)}
        <rect x="4" y="4" width="182" height="242" rx="8" fill="${p.body}" stroke="${p.bezel}" stroke-width="2.2"/>
        ${topSpec(14, 6, 162, p)}
        <rect x="9" y="9" width="172" height="232" rx="5" fill="${p.glass}" stroke="${p.keyStr}" stroke-width="1"/>
        <text x="22" y="25" fill="${p.mut}" font-size="8.5" font-weight="800">MiBOXER®</text>
        <text x="168" y="24" text-anchor="end" fill="${p.txt}" font-size="6.5" font-weight="800">2.4G RF</text>
        <!-- Left V-Bar + Center Wheel (with W) + Right Blue Sun V-Bar -->
        ${vSatPill2D(25, 42, 10.5, 86, u, p.keyStr, true)}
        ${colorRing(95, 85, 36, 12)}
        <g class="mbx-hit" data-act="set_white" style="cursor:pointer">
          <circle cx="95" cy="85" r="14" fill="${p.key}" stroke="${p.keyStr}" stroke-width="1.4"/>
          <text x="95" y="89" text-anchor="middle" fill="${p.txt}" font-size="11" font-weight="700">W</text>
        </g>
        ${blueBriPillV(153, 42, 12, 86)}
        ${rectRow}
        ${circRows}
      </svg>`;
    }

    // ---------------- 2. B1/T1, B2/T2, B3/T3, B4/T4 Square 86mm Strip Panels ----------------
    if(m.layout === 'b_strip'){
      let bars = '', midRow = '', rockers = '';
      if(m.kind === 'b1'){
        bars = segBarH(26, 56, 158, 12, 34, 'bri', 'brightness');
      } else if(m.kind === 'b2'){
        bars = segBarH(26, 44, 158, 11, 34, 'cct', 'kelvin') + segBarH(26, 74, 158, 11, 34, 'bri', 'brightness');
      } else if(m.kind === 'b3'){
        bars = segBarH(26, 44, 158, 11, 34, 'rgb', 'hue') + segBarH(26, 74, 158, 11, 34, 'bri', 'brightness');
      } else {
        // B4 / T4: Top rainbow bar; second row split left (CCT + Sat double row) & right (Brightness)
        bars = segBarH(26, 44, 158, 11, 34, 'rgb', 'hue')
             + segBarH(26, 73, 72, 5, 18, 'cct', 'kelvin')
             + segBarH(26, 79.5, 72, 5, 18, 'sat', 'saturation')
             + segBarH(112, 73, 72, 11.5, 18, 'bri', 'brightness');
      }
      if(m.kind === 'b1' || m.kind === 'b2'){
        midRow = keyBox(26, 102, 42, 22, 'ON', 'on', p)
               + keyBox(84, 102, 42, 22, '60S', 'night_mode', p, {sub:'Delay OFF'})
               + keyBox(142, 102, 42, 22, 'OFF', 'off', p);
        for(let z=1; z<=4; z++) rockers += vZoneRocker(26 + (z-1)*44.5, 138, 24, 48, z, String(z), az===z, p);
      } else {
        [['White','set_white'],['Mode','mode'],['Speed-','mode_speed_down'],['Speed+','mode_speed_up']].forEach(([l,a], i) => {
          midRow += keyBox(26 + i*41.5, 102, 33.5, 18, l, a, p, {fs:7.2});
        });
        [['All',0],['1',1],['2',2],['3',3],['4',4]].forEach(([lbl,z], i) => {
          rockers += vZoneRocker(26 + i*34.5, 136, 20, 48, z, lbl, az===z, p);
        });
      }
      return `<svg viewBox="0 0 210 210" width="${Math.round(210*sc)}" height="${Math.round(210*sc)}">
        <rect x="6" y="6" width="198" height="198" rx="11" fill="${p.body}" stroke="${p.bezel}" stroke-width="2.2"/>
        ${topSpec(18, 8, 174, p)}
        <rect x="11" y="11" width="188" height="188" rx="8" fill="${p.glass}" stroke="${p.keyStr}" stroke-width="1"/>
        <text x="26" y="30" fill="${p.mut}" font-size="9.5" font-weight="800">MiBOXER®</text>
        ${bars}${midRow}${rockers}
      </svg>`;
    }

    // ---------------- 3. B0 / B0-B Square 1-Zone RGB+CCT Wheel Panel ----------------
    if(m.layout === 'b0'){
      return `<svg viewBox="0 0 210 210" width="${Math.round(210*sc)}" height="${Math.round(210*sc)}">
        ${sharedDefs(u)}
        <rect x="6" y="6" width="198" height="198" rx="11" fill="${p.body}" stroke="${p.bezel}" stroke-width="2.2"/>
        ${topSpec(18, 8, 174, p)}
        <rect x="11" y="11" width="188" height="188" rx="8" fill="${p.glass}" stroke="${p.keyStr}" stroke-width="1"/>
        <text x="26" y="30" fill="${p.mut}" font-size="9.5" font-weight="800">MiBOXER®</text>
        ${vSatPill2D(32, 45, 10.5, 78, u, p.keyStr)}
        ${colorRing(105, 84, 34, 11.5)}
        <g class="mbx-hit" data-act="set_white" style="cursor:pointer">
          <circle cx="105" cy="84" r="13.5" fill="${p.key}" stroke="${p.keyStr}" stroke-width="1.4"/>
          <text x="105" y="88" text-anchor="middle" fill="${p.txt}" font-size="10.5" font-weight="700">W</text>
        </g>
        ${blueBriPillV(166, 45, 11.5, 78)}
        ${keyBox(28, 138, 33, 19, 'ON', 'on', p, {fs:8})}
        ${keyBox(70, 138, 33, 19, 'R', 'hue', p, {fs:8})}
        ${keyBox(112, 138, 33, 19, 'G', 'hue', p, {fs:8})}
        ${keyBox(154, 138, 33, 19, 'B', 'hue', p, {fs:8})}
        ${keyBox(28, 165, 33, 19, 'OFF', 'off', p, {fs:8})}
        ${keyBox(70, 165, 33, 19, 'M', 'mode', p, {fs:8})}
        <g class="mbx-hit" data-act="mode_speed_down" style="cursor:pointer">
          <rect x="112" y="165" width="33" height="19" rx="4" fill="${p.key}" stroke="${p.keyStr}" stroke-width="0.85"/>
          <line x1="114" y1="183" x2="143" y2="166" stroke="${p.keyStr}" stroke-width="0.7"/>
          <text x="121" y="174" fill="${p.txt}" font-size="7" font-weight="600">S-</text>
          <text x="134" y="182" text-anchor="middle" fill="${p.mut}" font-size="5.5">60s</text>
        </g>
        <g class="mbx-hit" data-act="mode_speed_up" style="cursor:pointer">
          <rect x="154" y="165" width="33" height="19" rx="4" fill="${p.key}" stroke="${p.keyStr}" stroke-width="0.85"/>
          <line x1="156" y1="183" x2="185" y2="166" stroke="${p.keyStr}" stroke-width="0.7"/>
          <text x="163" y="174" fill="${p.txt}" font-size="7" font-weight="600">S+</text>
          <text x="175" y="182" text-anchor="middle" fill="${p.mut}" font-size="5">10min</text>
        </g>
      </svg>`;
    }

    // ---------------- 4. B5 (4 Blue Vertical 11-Bar Columns + S1..S4 + 60S) ----------------
    if(m.layout === 'b5'){
      let cols = '', scenes = '';
      for(let z=1; z<=4; z++){
        const x = 30 + (z-1)*33;
        for(let b=0; b<11; b++){
          const op = (0.35 + (b/10)*0.65).toFixed(2);
          cols += `<rect class="mbx-hit" data-act="brightness" data-zone="${z}" x="${x}" y="${42 + b*7.5}" width="16" height="4.5" rx="1.5" fill="#0ea5e9" opacity="${op}" style="cursor:pointer"/>`;
        }
        cols += vZoneRocker(x - 3, 134, 22, 50, z, String(z), az===z, p);
      }
      ['S1','S2','S3','S4'].forEach((s, i) => { scenes += keyBox(160, 42 + i*31, 26, 18, s, `scene_${i+1}`, p, {fs:7.5, padKey:`scene_${i+1}`}); });
      scenes += keyBox(160, 166, 26, 18, '60S', 'btn_60s', p, {fs:7, sub:'Delay', padKey:'btn_60s'});
      return `<svg viewBox="0 0 210 210" width="${Math.round(210*sc)}" height="${Math.round(210*sc)}">
        <rect x="6" y="6" width="198" height="198" rx="11" fill="${p.body}" stroke="${p.bezel}" stroke-width="2.2"/>
        ${topSpec(18, 8, 174, p)}
        <rect x="11" y="11" width="188" height="188" rx="8" fill="${p.glass}" stroke="${p.keyStr}" stroke-width="1"/>
        <text x="26" y="30" fill="${p.mut}" font-size="9.5" font-weight="800">MiBOXER®</text>
        ${cols}${scenes}
      </svg>`;
    }

    // ---------------- 5. U1 / U2 / U3 US Portrait 3-Zone Panels ----------------
    if(m.layout === 'u_panel'){
      let bars = '';
      if(m.kind === 'u1') bars = segBarH(26, 62, 118, 13, 28, 'bri', 'brightness');
      else if(m.kind === 'u2') bars = segBarH(26, 44, 118, 12, 28, 'cct', 'kelvin') + segBarH(26, 74, 118, 12, 28, 'bri', 'brightness');
      else bars = segBarH(26, 39, 118, 11, 28, 'rgb', 'hue') + segBarH(26, 59, 118, 11, 28, 'sat', 'saturation') + segBarH(26, 79, 118, 11, 28, 'bri', 'brightness');

      const midLbl = m.kind === 'u3' ? ['W','set_white'] : ['60S','timer_60s'];
      const r2 = m.kind === 'u3'
        ? [['S-/◐','mode_speed_down'],['M','mode'],['S+/⊕','mode_speed_up']]
        : [['1␣','scene_1'],['2␣','scene_2'],['3␣','scene_3']];
      let zRow = '';
      for(let z=1; z<=3; z++) zRow += vZoneRocker(28 + (z-1)*44, 164, 26, 54, z, String(z), az===z, p);
      return `<svg viewBox="0 0 170 240" width="${Math.round(170*sc)}" height="${Math.round(240*sc)}">
        <rect x="8" y="6" width="154" height="228" rx="10" fill="${p.body}" stroke="${p.bezel}" stroke-width="2.2"/>
        ${topSpec(18, 8, 134, p)}
        <rect x="13" y="11" width="144" height="218" rx="7" fill="${p.glass}" stroke="${p.keyStr}" stroke-width="1"/>
        <text x="24" y="29" fill="${p.mut}" font-size="8.5" font-weight="800">MiBOXER®</text>
        ${bars}
        ${keyBox(26, 104, 30, 20, 'ON', 'on', p, {fs:7.5})}
        ${keyBox(70, 104, 30, 20, midLbl[0], midLbl[1], p, {fs:7.5, padKey: m.kind==='u3'?'set_white':'btn_60s'})}
        ${keyBox(114, 104, 30, 20, 'OFF', 'off', p, {fs:7.5})}
        ${keyBox(26, 132, 30, 20, r2[0][0], r2[0][1], p, {fs:7, padKey: m.kind==='u3'?'mode_speed_down':'scene_1'})}
        ${keyBox(70, 132, 30, 20, r2[1][0], r2[1][1], p, {fs:7.5, padKey: m.kind==='u3'?'mode':'scene_2'})}
        ${keyBox(114, 132, 30, 20, r2[2][0], r2[2][1], p, {fs:7, padKey: m.kind==='u3'?'mode_speed_up':'scene_3'})}
        ${zRow}
      </svg>`;
    }

    // ---------------- 6. M4 Italian Landscape 7-Column Panel ----------------
    if(m.layout === 'm4'){
      let cols = '';
      // Col 0: ON / All / OFF
      cols += keyBox(20, 98, 22, 68, 'All', 'zone', p, {zone:0, fs:7.5})
            + `<text x="31" y="111" text-anchor="middle" fill="${p.txt}" font-size="6.5" font-weight="700" pointer-events="none">ON</text>
               <text x="31" y="159" text-anchor="middle" fill="${p.txt}" font-size="6.5" font-weight="700" pointer-events="none">OFF</text>`;
      for(let z=1; z<=4; z++) cols += vZoneRocker(20 + z*29, 98, 22, 68, z, String(z), az===z, p);
      // Col 5: W / • / M, Col 6: + / S / -
      cols += keyBox(165, 98, 22, 68, '•', 'set_white', p, {fs:9})
            + `<text x="176" y="112" text-anchor="middle" fill="${p.txt}" font-size="7.5" font-weight="700" pointer-events="none">W</text>
               <text x="176" y="159" text-anchor="middle" fill="${p.txt}" font-size="7.5" font-weight="700" pointer-events="none">M</text>`;
      cols += keyBox(194, 98, 22, 68, 'S', 'mode_speed_up', p, {fs:8})
            + `<text x="205" y="112" text-anchor="middle" fill="${p.txt}" font-size="10" font-weight="700" pointer-events="none">+</text>
               <text x="205" y="159" text-anchor="middle" fill="${p.txt}" font-size="10" font-weight="700" pointer-events="none">−</text>`;
      return `<svg viewBox="0 0 236 184" width="${Math.round(236*sc)}" height="${Math.round(184*sc)}">
        <rect x="6" y="6" width="224" height="172" rx="10" fill="${p.body}" stroke="${p.bezel}" stroke-width="2.2"/>
        ${topSpec(16, 8, 204, p)}
        <text x="20" y="26" fill="${p.mut}" font-size="8.5" font-weight="800">MiBOXER®</text>
        <text x="216" y="25" text-anchor="end" fill="${p.txt}" font-size="6.5" font-weight="800">2.4G RF</text>
        ${segBarH(20, 38, 196, 12, 38, 'rgb', 'hue')}
        ${segBarH(20, 64, 88, 5.5, 18, 'cct', 'kelvin')}
        ${segBarH(20, 71.5, 88, 5.5, 18, 'sat', 'saturation')}
        ${segBarH(126, 64, 90, 13, 18, 'bri', 'brightness')}
        ${cols}
      </svg>`;
    }

    // ---------------- 7. K4 / ESR2T / ESR2 / B6 / PUSH3 / PUSH3-2 / PUSH Modules ----------------
    if(m.layout === 'k4'){
      let paddles = '';
      for(let z=1; z<=4; z++){
        const x = 14 + (z-1)*46;
        const active = az === z;
        paddles += `<g class="mbx-hit" data-act="zone_on" data-zone="${z}" data-pad-key="zone_${z}" style="cursor:pointer">
          <rect x="${x}" y="22" width="44" height="172" rx="4" fill="${active ? (p.b?'#0c4a6e':'#e0f2fe') : p.key}" stroke="${active ? '#38bdf8' : p.keyStr}" stroke-width="${active ? '2' : '1.6'}"/>
          <line x1="${x+4}" y1="30" x2="${x+40}" y2="30" stroke="${p.spec}" stroke-width="1"/>
          <line x1="${x+4}" y1="186" x2="${x+40}" y2="186" stroke="${p.keyStr}" stroke-width="1.4"/>
          <text x="${x+22}" y="112" text-anchor="middle" fill="${p.txt}" font-size="12" font-weight="800">${z}</text>
        </g>`;
      }
      return `<svg viewBox="0 0 210 210" width="${Math.round(210*sc)}" height="${Math.round(210*sc)}">
        <rect x="6" y="6" width="198" height="198" rx="9" fill="${p.body}" stroke="${p.bezel}" stroke-width="2.2"/>
        ${topSpec(16, 8, 178, p)}
        <circle cx="105" cy="14" r="2.8" fill="#0ea5e9"/>
        ${paddles}
      </svg>`;
    }

    if(m.layout === 'esr2t' || m.layout === 'esr2'){
      const isRelay = m.layout === 'esr2' || m.deviceRole === 'receiver_switch';
      const ledCol = '#38bdf8';
      const ledGlow = '#0ea5e9';
      return `<svg viewBox="0 0 210 210" width="${Math.round(210*sc)}" height="${Math.round(210*sc)}" data-esr2-piano="1" data-device-role="${isRelay ? 'receiver_switch' : 'remote_transmitter'}">
        <rect x="6" y="6" width="198" height="198" rx="9" fill="${p.body}" stroke="${p.bezel}" stroke-width="2.2"/>
        ${topSpec(16, 8, 178, p)}
        <g data-esr2-presence-sensor="1" pointer-events="none">
          <circle cx="105" cy="19" r="4.6" fill="${p.glass}" stroke="${p.keyStr}" stroke-width="1.2"/>
          <circle cx="105" cy="19" r="2.0" fill="${p.b ? '#0b1018' : '#1e293b'}"/>
        </g>
        <g class="mbx-hit" data-act="zone_on" data-zone="1" data-pad-key="zone_1" style="cursor:pointer">
          <rect x="16" y="32" width="87" height="158" rx="5" fill="${az===1 ? (p.b ? '#0c4a6e' : '#e0f2fe') : p.key}" stroke="${az===1 ? '#0284c7' : p.keyStr}" stroke-width="${az===1 ? '2' : '1.6'}"/>
          <line x1="22" y1="39" x2="97" y2="39" stroke="${p.spec}" stroke-width="1" opacity="0.65" pointer-events="none"/>
          <line x1="22" y1="181" x2="97" y2="181" stroke="${p.keyStr}" stroke-width="1.1" opacity="0.55" pointer-events="none"/>
          <rect data-esr2-led-bar="1" x="44" y="108" width="31" height="3.4" rx="1.7" fill="${ledGlow}" stroke="${ledCol}" stroke-width="0.5" pointer-events="none"/>
          <text x="59.5" y="166" text-anchor="middle" fill="${p.mut}" font-size="8.5" font-weight="800" pointer-events="none">1</text>
        </g>
        <g class="mbx-hit" data-act="zone_on" data-zone="2" data-pad-key="zone_2" style="cursor:pointer">
          <rect x="107" y="32" width="87" height="158" rx="5" fill="${az===2 ? (p.b ? '#0c4a6e' : '#e0f2fe') : p.key}" stroke="${az===2 ? '#0284c7' : p.keyStr}" stroke-width="${az===2 ? '2' : '1.6'}"/>
          <line x1="113" y1="39" x2="188" y2="39" stroke="${p.spec}" stroke-width="1" opacity="0.65" pointer-events="none"/>
          <line x1="113" y1="181" x2="188" y2="181" stroke="${p.keyStr}" stroke-width="1.1" opacity="0.55" pointer-events="none"/>
          <rect data-esr2-led-bar="2" x="135" y="108" width="31" height="3.4" rx="1.7" fill="${ledGlow}" stroke="${ledCol}" stroke-width="0.5" pointer-events="none"/>
          <text x="150.5" y="166" text-anchor="middle" fill="${p.mut}" font-size="8.5" font-weight="800" pointer-events="none">2</text>
        </g>
        <line x1="105" y1="32" x2="105" y2="190" stroke="${p.keyStr}" stroke-width="1.8" pointer-events="none"/>
        ${isRelay ? `<rect x="70" y="191.5" width="70" height="10" rx="4" fill="#0e7490" opacity="0.9"/><text x="105" y="198.8" text-anchor="middle" fill="#f0f9ff" font-size="5.6" font-weight="800" pointer-events="none">230V AC RELAY</text>` : ''}
        <text x="105" y="178" text-anchor="middle" fill="${p.mut}" stroke="${p.key}" stroke-width="3" paint-order="stroke" font-size="7.6" font-weight="800" pointer-events="none">MiBOXER®</text>
      </svg>`;
    }

    if(m.layout === 'b6'){
      return `<svg viewBox="0 0 210 210" width="${Math.round(210*sc)}" height="${Math.round(210*sc)}">
        ${sharedDefs(u)}
        <rect x="6" y="6" width="198" height="198" rx="11" fill="${p.body}" stroke="${p.bezel}" stroke-width="2.2"/>
        ${topSpec(18, 8, 174, p)}
        <rect x="11" y="11" width="188" height="188" rx="8" fill="${p.glass}" stroke="${p.keyStr}" stroke-width="1"/>
        <text x="24" y="28" fill="${p.mut}" font-size="8.5" font-weight="800">MiBOXER® · B6 SPI</text>
        ${segBarH(22, 38, 124, 11, 24, 'rgb', 'hue')}
        ${segBarH(22, 58, 124, 9, 20, 'bri', 'brightness')}
        ${segBarH(22, 76, 124, 9, 20, 'cct', 'pixel_length')}
        ${segBarH(22, 94, 124, 9, 20, 'sat', 'mode_speed')}
        ${keyBox(154, 38, 34, 18, 'S1', 'scene_1', p, {fs:7.5, padKey:'scene_1'})}
        ${keyBox(154, 62, 34, 18, 'S2', 'scene_2', p, {fs:7.5, padKey:'scene_2'})}
        ${keyBox(154, 86, 34, 18, 'S3', 'scene_3', p, {fs:7.5, padKey:'scene_3'})}
        ${keyBox(22, 124, 52, 22, 'RGBW', 'set_white', p, {fs:7.5, padKey:'set_white'})}
        ${keyBox(80, 124, 52, 22, 'MODE', 'mode', p, {fs:7.5, padKey:'mode'})}
        ${keyBox(138, 124, 50, 22, 'SHIFT', 'shift', p, {fs:7.2, padKey:'shift'})}
        ${keyBox(22, 158, 78, 26, 'ON', 'on', p, {fs:9, padKey:'on'})}
        ${keyBox(110, 158, 78, 26, 'OFF', 'off', p, {fs:9, padKey:'off'})}
      </svg>`;
    }

    if(m.layout === 'push3'){
      return `<svg viewBox="0 0 210 210" width="${Math.round(210*sc)}" height="${Math.round(210*sc)}">
        <rect x="6" y="6" width="198" height="198" rx="9" fill="${p.body}" stroke="${p.bezel}" stroke-width="2.2"/>
        ${topSpec(16, 8, 178, p)}
        <circle cx="105" cy="14" r="2.8" fill="#0ea5e9"/>
        <g class="mbx-hit" data-act="on" data-pad-key="push_paddle" style="cursor:pointer">
          <rect x="16" y="22" width="178" height="172" rx="6" fill="${p.key}" stroke="${p.keyStr}" stroke-width="1.6"/>
          <line x1="22" y1="32" x2="188" y2="32" stroke="${p.spec}" stroke-width="1.1"/>
          <line x1="22" y1="184" x2="188" y2="184" stroke="${p.keyStr}" stroke-width="1.5"/>
          <text x="105" y="108" text-anchor="middle" fill="${p.txt}" font-size="11" font-weight="800">PUSH</text>
          <text x="180" y="176" text-anchor="end" fill="${p.mut}" font-size="8.5" font-weight="800">MiBOXER®</text>
        </g>
      </svg>`;
    }

    if(m.layout === 'push3_2'){
      return `<svg viewBox="0 0 210 210" width="${Math.round(210*sc)}" height="${Math.round(210*sc)}">
        <rect x="6" y="6" width="198" height="198" rx="9" fill="${p.body}" stroke="${p.bezel}" stroke-width="2.2"/>
        ${topSpec(16, 8, 178, p)}
        <circle cx="105" cy="14" r="2.8" fill="#0ea5e9"/>
        <g class="mbx-hit" data-act="zone_on" data-zone="1" data-pad-key="zone_1" style="cursor:pointer">
          <rect x="16" y="22" width="87" height="172" rx="5" fill="${az===1?(p.b?'#0c4a6e':'#e0f2fe'):p.key}" stroke="${az===1?'#0284c7':p.keyStr}" stroke-width="${az===1?'2':'1.6'}"/>
          <line x1="22" y1="32" x2="97" y2="32" stroke="${p.spec}" stroke-width="1.1"/>
          <line x1="22" y1="184" x2="97" y2="184" stroke="${p.keyStr}" stroke-width="1.4"/>
          <text x="59.5" y="110" text-anchor="middle" fill="${p.txt}" font-size="13" font-weight="800">1</text>
        </g>
        <g class="mbx-hit" data-act="zone_on" data-zone="2" data-pad-key="zone_2" style="cursor:pointer">
          <rect x="107" y="22" width="87" height="172" rx="5" fill="${az===2?(p.b?'#0c4a6e':'#e0f2fe'):p.key}" stroke="${az===2?'#0284c7':p.keyStr}" stroke-width="${az===2?'2':'1.6'}"/>
          <line x1="113" y1="32" x2="188" y2="32" stroke="${p.spec}" stroke-width="1.1"/>
          <line x1="113" y1="184" x2="188" y2="184" stroke="${p.keyStr}" stroke-width="1.4"/>
          <text x="150.5" y="110" text-anchor="middle" fill="${p.txt}" font-size="13" font-weight="800">2</text>
        </g>
        <line x1="105" y1="22" x2="105" y2="194" stroke="${p.keyStr}" stroke-width="2"/>
        <text x="105" y="176" text-anchor="middle" fill="${p.mut}" stroke="${p.key}" stroke-width="3" paint-order="stroke" font-size="7.5" font-weight="800" pointer-events="none">MiBOXER®</text>
      </svg>`;
    }

    if(m.layout === 'push_mod'){
      const ch = m.ch || 1;
      const isAc = Boolean(m.ac);
      const keys = ch === 3 ? ['zone_1','zone_2','zone_3'] : ['input_s1','input_s2','input_s3'];
      const labels = ch === 3 ? ['Z1','Z2','Z3'] : (isAc ? ['S1 Bri','S2 CCT','S3 Col'] : ['S1 Bri','S2 CCT','S3 Col']);
      const subRow = ch === 3 ? 'S1=Z1 · S2=Z2 · S3=Z3 (ON/OFF+Bri)' : (isAc ? 'S1=ON/OFF+Bri · S2=CCT · S3=Color' : 'S1=Bri · S2=CCT · S3=Color');
      if (isAc) {
        const leads = [
          { x: 54, c: '#92400e', l: 'L' },
          { x: 79, c: '#2563eb', l: 'N' },
          { x: 105, c: '#ea580c', l: 'S1' },
          { x: 131, c: '#d97706', l: 'S2' },
          { x: 156, c: '#0d9488', l: 'S3' }
        ].map(w => `<line x1="${w.x}" y1="16" x2="${w.x}" y2="44" stroke="${w.c}" stroke-width="3.6" stroke-linecap="round"/><circle cx="${w.x}" cy="16" r="2.6" fill="#cbd5e1" stroke="${w.c}" stroke-width="1"/><text x="${w.x}" y="9.5" text-anchor="middle" fill="${w.c}" font-size="6.8" font-weight="900">${w.l}</text>`).join('');
        const btns = labels.map((lb, i) => keyBox(40 + i*44, 120, 41, 24, lb, keys[i], p, {fs:6.6, padKey:keys[i], rx:5})).join('');
        return `<svg viewBox="0 0 210 210" width="${Math.round(210*sc)}" height="${Math.round(210*sc)}" data-push-module="ac" data-dims-mm="49x49x25">
          ${leads}
          <rect x="30" y="44" width="150" height="128" rx="16" fill="${p.body}" stroke="${p.bezel}" stroke-width="2.2"/>
          ${topSpec(46, 46, 118, p)}
          <text x="105" y="67" text-anchor="middle" fill="${p.txt}" font-size="11.5" font-weight="900">${m.id}</text>
          <text x="105" y="80" text-anchor="middle" fill="${p.mut}" font-size="6.9" font-weight="700">AC 100–240V · 49×49×25mm</text>
          <rect x="42" y="88" width="126" height="22" rx="6" fill="#0e7490" opacity="0.14" stroke="#0e7490" stroke-width="1.1"/>
          <text x="105" y="102" text-anchor="middle" fill="${p.b?'#7dd3fc':'#0c4a6e'}" font-size="6.1" font-weight="800">${subRow}</text>
          ${btns}
          <g class="mbx-hit" data-pad-key="set_btn" data-act="set_btn" data-label="SET (3× Pair · 5× Unpair)" style="cursor:pointer">
            <rect x="52" y="150" width="106" height="15" rx="7.5" fill="#0e7490" stroke="#38bdf8" stroke-width="1"/>
            <text x="105" y="160.2" text-anchor="middle" fill="#f0f9ff" font-size="6.3" font-weight="800">SET · 3× Pair · 5× Unpair</text>
          </g>
          <text x="105" y="189" text-anchor="middle" fill="${p.mut}" font-size="7" font-weight="700">IN-WALL AC TRANSMITTER</text>
        </svg>`;
      }
      const bLeads = [
        { x: 69, c: '#475569', l: 'COM' },
        { x: 93, c: '#ea580c', l: 'S1' },
        { x: 117, c: '#d97706', l: 'S2' },
        { x: 141, c: '#0d9488', l: 'S3' }
      ].map(w => `<line x1="${w.x}" y1="34" x2="${w.x}" y2="62" stroke="${w.c}" stroke-width="2.6" stroke-linecap="round"/><circle cx="${w.x}" cy="34" r="2.2" fill="#e2e8f0" stroke="${w.c}" stroke-width="0.9"/><text x="${w.x}" y="27.5" text-anchor="middle" fill="${w.c}" font-size="6.2" font-weight="900">${w.l}</text>`).join('');
      const bBtns = labels.map((lb, i) => keyBox(55 + i*34, 114, 31, 18, lb, keys[i], p, {fs:5.4, padKey:keys[i], rx:4})).join('');
      return `<svg viewBox="0 0 210 210" width="${Math.round(210*sc)}" height="${Math.round(210*sc)}" data-push-module="battery" data-dims-mm="39x31x11">
        ${bLeads}
        <rect x="46" y="62" width="118" height="92" rx="13" fill="${p.body}" stroke="${p.bezel}" stroke-width="2.1"/>
        ${topSpec(58, 64, 94, p)}
        <circle cx="147" cy="77" r="7.5" fill="#cbd5e1" stroke="#64748b" stroke-width="1"/>
        <text x="147" y="79" text-anchor="middle" fill="#0f172a" font-size="4.2" font-weight="900">3V</text>
        <text x="97" y="81" text-anchor="middle" fill="${p.txt}" font-size="10.2" font-weight="900">${m.id}</text>
        <text x="105" y="93" text-anchor="middle" fill="${p.mut}" font-size="6.1" font-weight="700">CR2032 3V · 39×31×11mm</text>
        <text x="105" y="106" text-anchor="middle" fill="${p.b?'#7dd3fc':'#0c4a6e'}" font-size="5.5" font-weight="800">${subRow}</text>
        ${bBtns}
        <g class="mbx-hit" data-pad-key="set_btn" data-act="set_btn" data-label="SET (3× Pair · 5× Unpair)" style="cursor:pointer">
          <rect x="61" y="135.5" width="88" height="13.5" rx="6.75" fill="#0e7490" stroke="#38bdf8" stroke-width="0.9"/>
          <text x="105" y="144.6" text-anchor="middle" fill="#f0f9ff" font-size="5.5" font-weight="800">SET · 3× Pair · 5× Unpair</text>
        </g>
        <text x="105" y="175" text-anchor="middle" fill="${p.mut}" font-size="6.8" font-weight="700">MINI BATTERY TRANSMITTER</text>
      </svg>`;
    }

    if(m.layout === 'c2'){
      // Photo-verified 1:1 C2 (37×138mm): side-by-side ON | OFF, 5-diamond quincunx (4h, 8h, 0.5h, 1h, 2h), 4 horizontal | 1..4 O zone rockers
      const dm = (cx, cy, lbl, pk) => `<g class="mbx-hit" data-pad-key="${pk}" data-act="${pk}" style="cursor:pointer">
        <polygon points="${cx},${cy-13} ${cx+13},${cy} ${cx},${cy+13} ${cx-13},${cy}" fill="${p.key}" stroke="${p.keyStr}" stroke-width="1.5"/>
        <text x="${cx}" y="${cy+2.6}" text-anchor="middle" fill="${p.txt}" font-size="6.4" font-weight="800">${lbl}</text>
      </g>`;
      let zR = '';
      for(let z=1; z<=4; z++) zR += hZoneRocker(18, 174 + (z-1)*21, 90, 16.5, z, String(z), az===z, p);
      return `<svg viewBox="0 0 126 286" width="${Math.round(126*sc)}" height="${Math.round(286*sc)}">
        <rect x="9" y="6" width="108" height="274" rx="20" fill="${p.body}" stroke="${p.bezel}" stroke-width="2.2"/>
        ${topSpec(26, 8, 74, p)}
        <rect x="13" y="10" width="100" height="266" rx="17" fill="${p.glass}" stroke="${p.keyStr}" stroke-width="1"/>
        <text x="63" y="29" text-anchor="middle" fill="${p.txt}" font-size="7.5" font-weight="800">MiBOXER® C2</text>
        ${keyBox(18, 42, 42, 22, 'ON', 'on', p, {fs:7.8, padKey:'on', fill:p.b?'#f8fafc':'#0f172a', tc:p.b?'#0f172a':'#f8fafc', rx:6})}
        ${keyBox(66, 42, 42, 22, 'OFF', 'off', p, {fs:7.8, padKey:'off', rx:6})}
        <text x="63" y="80" text-anchor="middle" fill="${p.mut}" font-size="6.1" font-weight="800">DELAY TIMER</text>
        ${dm(63, 102, '4h', 'timer_4h')}
        ${dm(87, 126, '8h', 'timer_8h')}
        ${dm(63, 126, '0.5h', 'timer_0p5h')}
        ${dm(63, 150, '1h', 'timer_1h')}
        ${dm(39, 126, '2h', 'timer_2h')}
        ${zR}
      </svg>`;
    }

    if(m.layout === 'c_spi'){
      const isC10 = m.kind === 'c10';
      const isC9 = m.kind === 'c9';
      // Authentic 2×3 center grid + 4 horizontal sliders matching C6.pdf / C9.pdf / C10.pdf p.2
      const row1 = `
        ${keyBox(18, 146, 28, 18, 'ON', 'on', p, {fs:6.6, padKey:'on'})}
        ${keyBox(49, 146, 28, 18, isC9||isC10?'Static':'RGBW', 'set_white', p, {fs:5.8, padKey:'set_white'})}
        ${keyBox(80, 146, 28, 18, 'OFF', 'off', p, {fs:6.6, padKey:'off'})}`;
      const row2 = `
        ${keyBox(18, 169, 28, 18, isC9||isC10?'Music':'Shift', isC9||isC10?'music_mode':'shift', p, {fs:5.9, padKey:isC9||isC10?'music_mode':'shift'})}
        ${keyBox(49, 169, 28, 18, 'M', 'mode', p, {fs:7.2, padKey:'mode'})}
        ${keyBox(80, 169, 28, 18, isC9?'Lock':'S1', isC9?'lock_key':'scene_1', p, {fs:6.2, padKey:isC9?'lock_key':'scene_1'})}`;
      const bottomRow = isC10
        ? [1,2,3,4].map((z, i) => `
            <g class="mbx-hit" data-pad-key="zone_${z}" data-act="zone" data-zone="${z}" style="cursor:pointer">
              <rect x="${18 + i*23}" y="196" width="20" height="44" rx="4" fill="${p.key}" stroke="${az===z ? '#38bdf8' : p.keyStr}" stroke-width="${az===z ? 1.4 : 0.9}"/>
              <text x="${28 + i*23}" y="207" text-anchor="middle" fill="${p.txt}" font-size="6.2" font-weight="700">|</text>
              <text x="${28 + i*23}" y="221" text-anchor="middle" fill="${p.mut}" font-size="6.5" font-weight="800">${z}</text>
              <text x="${28 + i*23}" y="234" text-anchor="middle" fill="${p.txt}" font-size="5.6" font-weight="700">O</text>
            </g>`).join('')
        : (isC9
          ? [1,2,3,4].map((s, i) => `
            <g>
              <rect x="${18 + i*23}" y="196" width="20" height="44" rx="4" fill="${p.key}" stroke="${p.keyStr}" stroke-width="0.9"/>
              <line x1="${18 + i*23}" y1="218" x2="${38 + i*23}" y2="218" stroke="${p.keyStr}" stroke-width="0.7" opacity="0.5"/>
              <g class="mbx-hit" data-pad-key="scene_${s}" data-act="scene_${s}" style="cursor:pointer">
                <rect x="${18 + i*23}" y="196" width="20" height="22" fill="transparent"/>
                <text x="${28 + i*23}" y="210" text-anchor="middle" fill="${p.txt}" font-size="6.8" font-weight="700">${s}␣</text>
              </g>
              <g class="mbx-hit" data-pad-key="scene_${s+4}" data-act="scene_${s+4}" style="cursor:pointer">
                <rect x="${18 + i*23}" y="218" width="20" height="22" fill="transparent"/>
                <text x="${28 + i*23}" y="232" text-anchor="middle" fill="${p.txt}" font-size="6.8" font-weight="700">${s+4}␣</text>
              </g>
            </g>`).join('')
          : '');
      return `<svg viewBox="0 0 126 286" width="${Math.round(126*sc)}" height="${Math.round(286*sc)}">
        ${sharedDefs(u)}
        <rect x="9" y="6" width="108" height="274" rx="22" fill="${p.body}" stroke="${p.bezel}" stroke-width="2"/>
        ${segBarH(18, 42, 90, 10, 18, 'rgb', 'hue')}
        ${segBarH(18, 66, 90, 8, 16, 'cct', 'pixel_length')}
        ${segBarH(18, 88, 90, 8, 16, 'sat', 'mode_speed')}
        ${segBarH(18, 110, 90, 8, 16, 'bri', 'brightness')}
        ${row1}
        ${row2}
        ${bottomRow}
        <text x="63" y="262" text-anchor="middle" fill="${p.mut}" font-size="7.5" font-weight="800">MiBOXER® ${m.id}</text>
      </svg>`;
    }

    // ---------------- 8. FUT100 (1:1 CAD Matched to fut100_en_v1.0.pdf & Fut100_45649846513.webp) ----------------
    if(m.layout === 'fut100'){
      const curZ = (az !== null && az >= 0) ? az : 100;
      const zDisp = curZ === 0 ? 'ALL' : (curZ === 100 ? '100' : String(curZ).padStart(2, '0'));
      // 20 pages of 5 zones (Page 0 = zones 1..5, Page 1 = zones 6..10 ... Page 19 = zones 96..100)
      const baseZero = (curZ >= 1 && curZ <= 100) ? Math.floor((curZ - 1) / 5) * 5 : 95;
      const pageUpZ   = ((baseZero + 5) % 100) + 1;
      const pageDownZ = ((baseZero + 95) % 100) + 1;

      const zBtn = (x, y, slotIdx, lbl) => {
        const zNum = baseZero + slotIdx;
        return hZoneRocker(x, y, 40, 15, zNum, lbl, az === zNum, p);
      };

      // Dual-action S- / S+ button with independent left/right hitboxes
      const speedDualBtn = `<g>
        <rect x="65" y="217" width="40" height="15" rx="2.5" fill="${p.key}" stroke="${p.keyStr}" stroke-width="0.85"/>
        <text x="74" y="227" text-anchor="middle" fill="${p.txt}" font-size="7.2" font-weight="600">S−</text>
        <text x="96" y="227" text-anchor="middle" fill="${p.txt}" font-size="7.2" font-weight="600">S+</text>
        <rect class="mbx-hit" data-act="mode_speed_down" x="65" y="217" width="20" height="15" fill="transparent" style="cursor:pointer"/>
        <rect class="mbx-hit" data-act="mode_speed_up"   x="85" y="217" width="20" height="15" fill="transparent" style="cursor:pointer"/>
      </g>`;

      // Crisp vector Child-Lock / Copy button [ 🔒 / ⧉ ] (no emoji font glitches!)
      const lockCopyBtn = `<g class="mbx-hit" data-act="mode" style="cursor:pointer">
        <rect x="79" y="159" width="26" height="16" rx="2.5" fill="${p.key}" stroke="${p.keyStr}" stroke-width="0.85"/>
        <!-- Padlock icon -->
        <rect x="83.5" y="166.8" width="5.2" height="4.2" rx="0.7" fill="none" stroke="${p.txt}" stroke-width="0.9"/>
        <path d="M 84.6 166.8 V 165.2 A 1.5 1.5 0 0 1 87.6 165.2 V 166.8" fill="none" stroke="${p.txt}" stroke-width="0.9"/>
        <!-- Slash -->
        <line x1="90.5" y1="171" x2="93.2" y2="163.5" stroke="${p.txt}" stroke-width="0.85"/>
        <!-- Overlapping Copy-Link squares -->
        <rect x="94.5" y="164" width="4.2" height="4.2" rx="0.6" fill="none" stroke="${p.txt}" stroke-width="0.85"/>
        <rect x="96.5" y="166.5" width="4.2" height="4.2" rx="0.6" fill="${p.key}" stroke="${p.txt}" stroke-width="0.85"/>
      </g>`;

      // Scene 1/2 & Scene 3/M buttons with independent left/right hitboxes
      const trayGlyph = (cx, yBottom, num) => `
        <path d="M ${cx-5.5} ${yBottom-3.2} V ${yBottom} H ${cx+5.5} V ${yBottom-3.2}" fill="none" stroke="#0284c7" stroke-width="1"/>
        <text x="${cx}" y="${yBottom-1.8}" text-anchor="middle" fill="#0284c7" font-size="6.4" font-weight="700">${num}</text>`;

      const sceneRow = `<g>
        <rect x="21" y="236" width="40" height="15" rx="2.5" fill="${p.key}" stroke="${p.keyStr}" stroke-width="0.85"/>
        ${trayGlyph(30.5, 247.5, '1')}
        ${trayGlyph(51.5, 247.5, '2')}
        <rect class="mbx-hit" data-pad-key="scene_1" data-act="scene_1" data-scene="1" data-label="Scene 1" x="21" y="236" width="20" height="15" fill="transparent" style="cursor:pointer"><title>Scene 1 — Short: Activate · Hold 3s: Save</title></rect>
        <rect class="mbx-hit" data-pad-key="scene_2" data-act="scene_2" data-scene="2" data-label="Scene 2" x="41" y="236" width="20" height="15" fill="transparent" style="cursor:pointer"><title>Scene 2 — Short: Activate · Hold 3s: Save</title></rect>

        <rect x="65" y="236" width="40" height="15" rx="2.5" fill="${p.key}" stroke="${p.keyStr}" stroke-width="0.85"/>
        ${trayGlyph(74.5, 247.5, '3')}
        <text x="95.5" y="246.2" text-anchor="middle" fill="#0284c7" font-size="7.5" font-weight="700">M</text>
        <rect class="mbx-hit" data-pad-key="scene_3" data-act="scene_3" data-scene="3" data-label="Scene 3" x="65" y="236" width="20" height="15" fill="transparent" style="cursor:pointer"><title>Scene 3 — Short: Activate · Hold 3s: Save</title></rect>
        <rect class="mbx-hit" data-pad-key="mode"    data-act="mode"    data-label="Dynamic Mode (M)" x="85" y="236" width="20" height="15" fill="transparent" style="cursor:pointer"/>
      </g>`;

      return `<svg viewBox="0 0 126 296" width="${Math.round(126*sc)}" height="${Math.round(296*sc)}">
        ${sharedDefs(u)}
        <!-- Outer body: curved crown & base matching Fut100_45649846513.webp -->
        <rect x="9" y="4" width="108" height="288" rx="26" fill="${p.body}" stroke="${p.bezel}" stroke-width="2.2"/>
        ${topSpec(34, 6, 58, p)}
        <!-- Contoured Top Screen Bezel (curved top arch + crisp lower corners) -->
        <path d="M 17 30 C 17 15, 32 11, 63 11 C 94 11, 109 15, 109 30 L 109 73 Q 109 77 105 77 L 21 77 Q 17 77 17 73 Z" fill="${p.key}" stroke="${p.keyStr}" stroke-width="1.2"/>
        <text x="63" y="22.5" text-anchor="middle" fill="${p.txt}" font-size="7" font-weight="800" letter-spacing="0.3">MiBOXER®</text>

        <!-- Monochrome Segmented LCD Window -->
        <rect x="25" y="26.5" width="76" height="40" rx="1.5" fill="#cde5d2" stroke="#334155" stroke-width="1.6"/>
        <!-- LCD Padlock + 3-Bar Battery Icon (top right) -->
        <rect x="82" y="30" width="3.4" height="2.8" fill="none" stroke="#1e293b" stroke-width="0.7"/>
        <path d="M 82.7 30 V 28.9 A 1 1 0 0 1 84.7 28.9 V 30" fill="none" stroke="#1e293b" stroke-width="0.7"/>
        <rect x="88" y="28.7" width="9.5" height="4.2" rx="0.5" fill="none" stroke="#1e293b" stroke-width="0.7"/>
        <rect x="97.5" y="29.8" width="1" height="2" fill="#1e293b"/>
        <rect x="89.2" y="29.6" width="2" height="2.4" fill="#1e293b"/>
        <rect x="91.9" y="29.6" width="2" height="2.4" fill="#1e293b"/>
        <rect x="94.6" y="29.6" width="2" height="2.4" fill="#1e293b"/>

        <!-- LCD Left Column: Giant 7-Seg Zone + Mode 8 + Save 3 -->
        <text data-seven-seg="1" x="27.5" y="44" fill="#0f172a" font-family="monospace" font-size="16" font-weight="900" letter-spacing="-0.8">${zDisp}</text>
        <text x="27.5" y="53.5" fill="#1e293b" font-size="5" font-weight="700">Mode <tspan font-family="monospace" font-size="6.8" font-weight="800">8</tspan></text>
        <text x="27.5" y="62.5" fill="#1e293b" font-size="5" font-weight="700">Save <tspan font-family="monospace" font-size="6.8" font-weight="800">3</tspan></text>

        <!-- LCD Right Column: Stacked RGB/CCT 8888K, DIM 100%, SAT 100% -->
        <text x="58" y="39.5" fill="#1e293b" font-size="4.3" font-weight="800">RGB</text>
        <text x="58" y="43.8" fill="#1e293b" font-size="4.3" font-weight="800">CCT</text>
        <text x="98.5" y="43.5" text-anchor="end" fill="#0f172a" font-family="monospace" font-size="8.2" font-weight="800">2700<tspan font-size="5.2">K</tspan></text>
        <text x="58" y="53.5" fill="#1e293b" font-size="5" font-weight="800">DIM</text>
        <text x="98.5" y="53.5" text-anchor="end" fill="#0f172a" font-family="monospace" font-size="8" font-weight="800">100<tspan font-size="5.2">%</tspan></text>
        <text x="58" y="62.5" fill="#1e293b" font-size="5" font-weight="800">SAT</text>
        <text x="98.5" y="62.5" text-anchor="end" fill="#0f172a" font-family="monospace" font-size="8" font-weight="800">100<tspan font-size="5.2">%</tspan></text>

        <!-- Recessed Pill Indicator Light below LCD -->
        <rect x="59.5" y="71.2" width="7" height="2.4" rx="1.2" fill="#f1f5f9" stroke="#64748b" stroke-width="0.7"/>

        <!-- 3 Horizontal Touch Pills: Color Slider, Saturation/CCT Slider, Dimming Slider -->
        <rect class="mbx-hit" data-act="hue" data-val="180" x="21" y="86" width="84" height="9.5" rx="4.75" fill="url(#hrgb_${u})" stroke="#cbd5e1" stroke-width="0.6" style="cursor:pointer"/>
        ${dualCctSatPillH(21, 106, 84, 9.5, u)}
        ${blueBriPillH(21, 126, 84, 9.5)}

        <!-- 2x3 Upper Rectangular Key Matrix: [ON] [△] [OFF] / [W] [▽] [Lock/Copy] -->
        ${keyBox(21, 140, 26, 16, 'ON', 'zone_on', p, {zone:0, fs:7.2, rx:2.5})}
        <g class="mbx-hit" data-act="zone" data-zone="${pageUpZ}" style="cursor:pointer">
          <rect x="50" y="140" width="26" height="16" rx="2.5" fill="${p.key}" stroke="${p.keyStr}" stroke-width="0.85"/>
          <polygon points="63,144.8 66.5,151 59.5,151" fill="none" stroke="${p.txt}" stroke-width="1.1" stroke-linejoin="round"/>
        </g>
        ${keyBox(79, 140, 26, 16, 'OFF', 'zone_off', p, {zone:0, fs:7.2, rx:2.5})}

        ${keyBox(21, 159, 26, 16, 'W', 'set_white', p, {fs:7.2, rx:2.5})}
        <g class="mbx-hit" data-act="zone" data-zone="${pageDownZ}" style="cursor:pointer">
          <rect x="50" y="159" width="26" height="16" rx="2.5" fill="${p.key}" stroke="${p.keyStr}" stroke-width="0.85"/>
          <polygon points="59.5,164 66.5,164 63,170.2" fill="none" stroke="${p.txt}" stroke-width="1.1" stroke-linejoin="round"/>
        </g>
        ${lockCopyBtn}

        <!-- 4x2 Lower Dual-Bank Zone & Scene Matrix -->
        ${zBtn(21, 179, 1, '1/6')}
        ${zBtn(65, 179, 2, '2/7')}
        ${zBtn(21, 198, 3, '3/8')}
        ${zBtn(65, 198, 4, '4/9')}
        ${zBtn(21, 217, 5, '5/0')}
        ${speedDualBtn}
        ${sceneRow}

        <!-- Authentic Bottom 2.4G RF + Waves + Model No.: FUT100 -->
        <text x="58" y="264" text-anchor="middle" fill="#0f172a" font-size="6.8" font-weight="900" letter-spacing="0.4">2.4G RF</text>
        <circle cx="75.5" cy="262" r="1" fill="#0f172a"/>
        <path d="M 77 259.8 A 3 3 0 0 1 77 264.2" fill="none" stroke="#0f172a" stroke-width="0.9"/>
        <path d="M 78.8 258.2 A 5 5 0 0 1 78.8 265.8" fill="none" stroke="#0f172a" stroke-width="0.9"/>
        <text x="63" y="270.5" text-anchor="middle" fill="#475569" font-size="4.8" font-weight="600">Model No.: FUT100</text>
      </svg>`;
    }

    // ---------------- 9. FUT089 (8-Zone, White & Black) & FUT089S (6-Zone + 4 Scenes) — Matched to FUT089/089S_EN_V1.0.pdf ----------------
    if(m.layout === 'fut089' || m.layout === 'fut089s'){
      const isSix = m.layout === 'fut089s' || Boolean(m.sixZone);
      let zGrid = '';
      const maxPairs = isSix ? 3 : 4;
      for(let r=0; r<maxPairs; r++){
        const zL = r*2 + 1, zR = r*2 + 2;
        zGrid += hZoneRocker(22, 178 + r*17, 38, 14, zL, String(zL), az===zL, p);
        zGrid += hZoneRocker(64, 178 + r*17, 38, 14, zR, String(zR), az===zR, p);
      }
      if(isSix){
        zGrid += sceneSlotPair(22, 178 + 3*17, 38, 14, '1', '2', p);
        zGrid += sceneSlotPair(64, 178 + 3*17, 38, 14, '3', '4', p);
      }
      return `<svg viewBox="0 0 124 288" width="${Math.round(124*sc)}" height="${Math.round(288*sc)}">
        ${sharedDefs(u)}
        <!-- 47x153mm slim rectangular body with authentic corner radius -->
        <rect x="12" y="4" width="100" height="280" rx="15" fill="${p.body}" stroke="${p.bezel}" stroke-width="2.2"/>
        ${topSpec(28, 6, 68, p)}
        ${colorRing(62, 50, 27, 11.5)}
        <circle cx="62" cy="50" r="15.5" fill="${p.body}" stroke="${p.keyStr}" stroke-width="1.2"/>
        <circle cx="62" cy="50" r="4.2" fill="none" stroke="${p.keyStr}" stroke-width="1.1"/>
        ${dualCctSatPillH(22, 95, 80, 9.5, u)}
        ${blueBriPillH(22, 115, 80, 9.5)}
        ${keyBox(22, 136, 24, 15, 'ON', 'zone_on', p, {zone:0, fs:7, rx:2.5, padKey:'on'})}
        ${keyBox(50, 136, 24, 15, 'W', 'set_white', p, {fs:7, rx:2.5, padKey:'set_white'})}
        ${keyBox(78, 136, 24, 15, 'OFF', 'zone_off', p, {zone:0, fs:7, rx:2.5, padKey:'off'})}
        ${keyBox(22, 154, 24, 15, 'S-', 'mode_speed_down', p, {fs:7, rx:2.5, padKey:'mode_speed_down'})}
        ${keyBox(50, 154, 24, 15, 'M', 'mode', p, {fs:7, rx:2.5, padKey:'mode'})}
        ${keyBox(78, 154, 24, 15, 'S+', 'mode_speed_up', p, {fs:7, rx:2.5, padKey:'mode_speed_up'})}
        ${zGrid}
        <text x="62" y="266" text-anchor="middle" fill="${p.txt}" font-size="8.2" font-family="serif" font-weight="700">MiBoxer®</text>
      </svg>`;
    }

    // ---------------- 10. FUT092 (White w/ Lime Keys & Black w/ Dark Keys) — Matched 1:1 to FUT092_EN_V1.0.pdf & FUT092_Black_92SYT.png ----------------
    if(m.layout === 'fut092'){
      const kFill = p.b ? '#242c3d' : '#e2ec4c';
      const kTxt  = p.b ? '#f1f5f9' : '#0f172a';
      const kStr  = p.b ? '#8b9bb4' : '#64748b';
      const rimCol = p.b ? '#64748b' : '#475569';

      // 4 aligned stadium/capsule zone rockers (1, 2, 3, 4)
      let zCols = '';
      for(let z=1; z<=4; z++){
        zCols += vZoneRocker(23.5 + (z-1)*22.2, 194, 14.2, 41, z, String(z), az===z, p, kFill, kTxt);
      }

      // Top crescent Master ON (—) and Master OFF (O)
      const masterOn  = crescentKey(46, 24, 18, 11, 4.5, kFill, kStr, 'zone_on',
        `<line x1="42.5" y1="25.5" x2="49.5" y2="25.5" stroke="${kTxt}" stroke-width="1.6" stroke-linecap="round"/>`, 0);
      const masterOff = crescentKey(82, 24, 18, 11, 4.5, kFill, kStr, 'zone_off',
        `<circle cx="82" cy="25.5" r="2.6" fill="none" stroke="${kTxt}" stroke-width="1.25"/>`, 0);

      // 3 stacked center crescent smile buttons: S+, M, S-
      const cSplus  = crescentKey(64, 141, 25, 13, 5.2, kFill, kStr, 'mode_speed_up',
        `<text x="64" y="145" text-anchor="middle" fill="${kTxt}" font-size="7.5" font-weight="700">S+</text>`);
      const cMode   = crescentKey(64, 159, 25, 13, 5.2, kFill, kStr, 'mode',
        `<text x="64" y="163" text-anchor="middle" fill="${kTxt}" font-size="7.5" font-weight="700">M</text>`);
      const cSminus = crescentKey(64, 177, 25, 13, 5.2, kFill, kStr, 'mode_speed_down',
        `<text x="64" y="181" text-anchor="middle" fill="${kTxt}" font-size="7.5" font-weight="700">S-</text>`);

      return `<svg viewBox="0 0 128 268" width="${Math.round(128*sc)}" height="${Math.round(268*sc)}">
        ${sharedDefs(u)}
        <!-- Subtle outer blue/dark housing rim + smooth barrel-stadium faceplate -->
        <path d="M 64 4 C 99 4, 115 26, 116 134 C 115 242, 99 264, 64 264 C 29 264, 13 242, 12 134 C 13 26, 29 4, 64 4 Z" fill="${p.body}" stroke="${rimCol}" stroke-width="1.8"/>
        <path d="M 64 6 C 97 6, 113 28, 114 134 C 113 240, 97 262, 64 262 C 31 262, 15 240, 14 134 C 15 28, 31 6, 64 6 Z" fill="none" stroke="${p.bezel}" stroke-width="0.9"/>
        ${masterOn}${masterOff}
        <!-- Colour Ring + Center Cap with Indicator -->
        ${colorRing(64, 71, 29, 13)}
        <circle cx="64" cy="71" r="16" fill="${p.body}" stroke="${p.bezel}" stroke-width="0.7"/>
        <circle cx="64" cy="71" r="3.8" fill="none" stroke="${p.keyStr}" stroke-width="0.85"/>
        <!-- Concentric Curved Color Temperature Smile Arc -->
        <path class="mbx-hit" data-act="kelvin" data-val="50" d="M 30.5 110.5 A 48 48 0 0 0 97.5 110.5" fill="none" stroke="url(#cct_${u})" stroke-width="11.5" stroke-linecap="round" style="cursor:pointer"/>
        <!-- Left 2D Saturation Capsule + Center Crescent S+/M/S- + Right Blue Sun Dimming Capsule -->
        ${vSatPill2D(25, 135, 13, 50, u, p.keyStr)}
        ${cSplus}${cMode}${cSminus}
        ${blueBriPillV(90, 135, 13, 50)}
        ${zCols}
        <text x="64" y="250" text-anchor="middle" fill="${p.txt}" font-family="serif" font-size="8.2" font-weight="700">MiBoxer®</text>
      </svg>`;
    }

    // ---------------- 11. FUT088 Rectangular 1-Zone Full-Touch (47x134mm, Matched to FUT088_EN_V1.0.pdf) ----------------
    if(m.layout === 'fut088'){
      const yf = p.b ? p.key : '#e8eb46', yt = p.b ? p.txt : '#0f172a', ys = p.keyStr;
      const diagTimerKey = (x, y, topTxt, botTxt, act) => `<g class="mbx-hit" data-act="${act}" style="cursor:pointer">
        <rect x="${x}" y="${y}" width="21" height="18" rx="3.5" fill="${yf}" stroke="${ys}" stroke-width="1.4"/>
        <line x1="${x+3}" y1="${y+15}" x2="${x+18}" y2="${y+3}" stroke="${yt}" stroke-width="0.9"/>
        <text x="${x+6.5}" y="${y+8}" text-anchor="middle" fill="${yt}" font-size="6.2" font-weight="700">${topTxt}</text>
        <circle cx="${x+15.5}" cy="${y+7.2}" r="2.4" fill="none" stroke="${yt}" stroke-width="0.75"/>
        <polyline points="${x+15.5},${y+5.7} ${x+15.5},${y+7.3} ${x+16.7},${y+7.3}" fill="none" stroke="${yt}" stroke-width="0.7"/>
        <text x="${x+11.5}" y="${y+15.8}" text-anchor="middle" fill="${yt}" font-size="5.2" font-weight="700">${botTxt}</text>
      </g>`;

      return `<svg viewBox="0 0 120 266" width="${Math.round(120*sc)}" height="${Math.round(266*sc)}">
        ${sharedDefs(u)}
        <rect x="13" y="6" width="94" height="254" rx="6" fill="${p.body}" stroke="${p.bezel}" stroke-width="2.2"/>
        ${topSpec(20, 8, 80, p)}
        ${colorRing(60, 54, 27, 11.5)}
        <circle cx="60" cy="54" r="15.2" fill="${p.body}" stroke="${p.keyStr}" stroke-width="1.2"/>
        <circle cx="60" cy="54" r="4" fill="none" stroke="${p.keyStr}" stroke-width="1.1"/>
        ${dualCctSatPillH(23, 98, 74, 9.5, u)}
        ${blueBriPillH(23, 118, 74, 9.5)}
        ${keyBox(23, 142, 21, 18, 'ON', 'on', p, {fill:yf, tc:yt, rx:3.5, fs:7})}
        ${keyBox(49.5, 142, 21, 18, 'W', 'set_white', p, {fill:yf, tc:yt, rx:3.5, fs:7})}
        ${keyBox(76, 142, 21, 18, 'OFF', 'off', p, {fill:yf, tc:yt, rx:3.5, fs:7})}
        ${keyBox(23, 167, 21, 18, 'R', 'hue', p, {fill:yf, tc:yt, rx:3.5, fs:7.5})}
        ${keyBox(49.5, 167, 21, 18, 'G', 'hue', p, {fill:yf, tc:yt, rx:3.5, fs:7.5})}
        ${keyBox(76, 167, 21, 18, 'B', 'hue', p, {fill:yf, tc:yt, rx:3.5, fs:7.5})}
        ${diagTimerKey(23, 192, 'S-', '60s', 'mode_speed_down')}
        ${keyBox(49.5, 192, 21, 18, 'M', 'mode', p, {fill:yf, tc:yt, rx:3.5, fs:7.5})}
        ${diagTimerKey(76, 192, 'S+', '10min', 'mode_speed_up')}
        <text x="60" y="238" text-anchor="middle" font-size="8.5" font-weight="800"><tspan fill="#e11d48">Mi</tspan><tspan fill="${p.txt}">BOXER®</tspan></text>
      </svg>`;
    }

    // ---------------- 12. Pebble 4-Zone Family: FUT096, FUT095, FUT094 (CAD-Matched to fut094_en_v1.0.pdf) ----------------
    if(m.layout === 'fut_pebble'){
      const is95 = m.kind === 'fut095', is94 = m.kind === 'fut094';
      const kf = is95 ? '#18181b' : (p.b ? '#242c3d' : (is94 ? '#f2e76d' : '#facc15'));
      const kt = (is95 || p.b) ? '#f8fafc' : '#0f172a';
      let zCols = '';
      for(let z=1; z<=4; z++){
        const dy = (z===1 || z===4) ? 178 : 185;
        zCols += vZoneRocker(23 + (z-1)*22.5, dy, 14.5, 42, z, String(z), az===z, p, kf, kt);
      }
      const topMaster = is95 ? '' : `
        <rect x="42" y="21" width="44" height="14" rx="7" fill="${p.key}" stroke="${p.keyStr}" stroke-width="1.4"/>
        <line class="mbx-hit" data-act="zone_on" data-zone="0" x1="48" y1="28" x2="55" y2="28" stroke="${p.txt}" stroke-width="1.6" stroke-linecap="round" style="cursor:pointer"/>
        <circle class="mbx-hit" data-act="zone_off" data-zone="0" cx="76" cy="28" r="3.3" fill="none" stroke="${p.txt}" stroke-width="1.3" style="cursor:pointer"/>`;

      const f95Dots = ['#ef4444','#f97316','#eab308','#22c55e','#06b6d4','#2563eb','#6366f1','#db2777'].map((col, idx) => {
        const a = (idx * 45 - 90) * Math.PI / 180;
        const dx = (64 + 27 * Math.cos(a)).toFixed(1), dy = (76 + 27 * Math.sin(a)).toFixed(1);
        return `<circle class="mbx-hit" data-act="hue" data-val="${idx*45}" cx="${dx}" cy="${dy}" r="6.8" fill="${col}" stroke="#18181b" stroke-width="1.4" style="cursor:pointer"/>`;
      }).join('') + `<g class="mbx-hit" data-act="set_white" style="cursor:pointer"><circle cx="64" cy="76" r="11.5" fill="#f8fafc" stroke="#18181b" stroke-width="1.5"/><text x="64" y="79" text-anchor="middle" fill="#0f172a" font-size="8" font-weight="800">W</text></g>`;
      const wheel = is95
        ? `<circle cx="64" cy="76" r="37" fill="${p.glass}" stroke="${p.keyStr}" stroke-width="1.4"/>${f95Dots}`
        : (is94
          ? `<circle cx="64" cy="78" r="35" fill="${p.slot}" opacity="0.45"/>
             <path class="mbx-hit" data-act="kelvin" data-val="50" d="M 44.6 99.5 A 29 29 0 1 1 83.4 99.5" fill="none" stroke="url(#cct_${u})" stroke-width="13.5" stroke-linecap="round" style="cursor:pointer"/>
             <circle cx="64" cy="78" r="17" fill="${p.body}" stroke="${p.keyStr}" stroke-width="1.2"/>
             <circle cx="64" cy="78" r="5" fill="#94a3b8" opacity="0.8"/>`
          : colorRing(64, 76, 29, 12.5));

      let crescent = '';
      if(is94){
        let arcDots = '';
        [121,111,101,91,81,71,61].forEach((deg, idx) => {
          const rad = deg * Math.PI / 180;
          const cx = (64 + 51 * Math.cos(rad)).toFixed(1);
          const cy = (75 + 51 * Math.sin(rad)).toFixed(1);
          arcDots += `<circle cx="${cx}" cy="${cy}" r="${(1.0 + idx*0.18).toFixed(2)}" fill="#fff" pointer-events="none"/>`;
        });
        crescent = `<g class="mbx-hit" data-act="brightness" data-val="85" style="cursor:pointer">
          <path d="M 28.5 111.5 A 51 51 0 0 0 99.5 111.5" fill="none" stroke="#0999dc" stroke-width="12" stroke-linecap="round"/>
          <text x="29" y="114" text-anchor="middle" fill="#fff" font-size="6.5">☀</text>
          ${arcDots}
          <text x="98.5" y="115" text-anchor="middle" fill="#fff" font-size="9.5">☀</text>
        </g>`;
      } else {
        crescent = `<g class="mbx-hit" data-act="brightness" data-val="85" style="cursor:pointer">
          <path d="M 31 116 A 48 48 0 0 0 97 116" fill="none" stroke="${p.txt}" stroke-width="4.5" stroke-linecap="round"/>
          <text x="26" y="116" fill="${p.mut}" font-size="6.5">☀</text><text x="99" y="117" fill="${p.txt}" font-size="9">☀</text>
        </g>`;
      }

      let midBtns = '';
      if(is95){
        midBtns = keyBox(30, 134, 30, 15, 'ON', 'zone_on', p, {zone:0, fill:'#18181b', tc:'#fff', fs:7.5})
                + keyBox(68, 134, 30, 15, 'OFF', 'zone_off', p, {zone:0, fill:'#18181b', tc:'#fff', fs:7.5})
                + keyBox(30, 155, 18, 16, 'S-', 'mode_speed_down', p, {fill:'#18181b', tc:'#fff', rx:8, fs:7})
                + keyBox(55, 155, 18, 16, 'M', 'mode', p, {fill:'#18181b', tc:'#fff', rx:8, fs:7})
                + keyBox(80, 155, 18, 16, 'S+', 'mode_speed_up', p, {fill:'#18181b', tc:'#fff', rx:8, fs:7});
      } else {
        const lbls = is94 ? ['S1','S2','S3'] : ['S-','M','S+'];
        const acts = is94 ? ['scene_1','scene_2','scene_3'] : ['mode_speed_down','mode','mode_speed_up'];
        const pks  = is94 ? ['scene_1','scene_2','scene_3'] : ['mode_speed_down','mode','mode_speed_up'];
        midBtns = `<g transform="rotate(23 36 146)">${keyBox(24, 139, 24, 13.5, lbls[0], acts[0], p, {fill:kf, tc:kt, rx:5, fs:7.5, padKey:pks[0]})}</g>`
                + keyBox(51, 146, 26, 13.5, lbls[1], acts[1], p, {fill:kf, tc:kt, rx:5, fs:7.5, padKey:pks[1]})
                + `<g transform="rotate(-23 92 146)">${keyBox(80, 139, 24, 13.5, lbls[2], acts[2], p, {fill:kf, tc:kt, rx:5, fs:7.5, padKey:pks[2]})}</g>`;
      }
      const brandFooter = is94
        ? `<text x="64" y="243" text-anchor="middle" font-size="8" font-weight="800"><tspan fill="#e11d48">Mi</tspan><tspan fill="${p.txt}">BOXER®</tspan></text>
           <text x="64" y="250" text-anchor="middle" fill="${p.mut}" font-size="4.8">Model No.: FUT094</text>`
        : `<text x="64" y="246" text-anchor="middle" fill="${p.txt}" font-family="serif" font-size="8" font-weight="700">MiBoxer®</text>`;

      return `<svg viewBox="0 0 128 268" width="${Math.round(128*sc)}" height="${Math.round(268*sc)}">
        ${sharedDefs(u)}
        <path d="M 64 5 C 97 5, 114 34, 116 122 C 118 202, 106 263, 64 263 C 22 263, 10 202, 12 122 C 14 34, 31 5, 64 5 Z" fill="${p.body}" stroke="${p.bezel}" stroke-width="2.2"/>
        ${topMaster}${wheel}${crescent}${midBtns}${zCols}${brandFooter}
      </svg>`;
    }

    // ---------------- 13. Classic Pebble: FUT007 (4-Dot D-Pad, No Center Button) & FUT006 (12-Tick Wheel + Center Mode Button) ----------------
    if(m.layout === 'fut_classic'){
      const is06 = m.kind === 'fut006';
      let ring = `<circle cx="64" cy="112" r="34" fill="#18181b" stroke="#64748b" stroke-width="1.8"/>`;
      if(is06){
        ring += `<circle cx="64" cy="112" r="16" fill="#f8fafc" stroke="#64748b" stroke-width="1.4"/>`;
        for(let i=0; i<12; i++){
          const a = (i*30)*Math.PI/180;
          ring += `<line class="mbx-hit" data-act="brightness" data-val="${(i+1)*8}" x1="${(64+20*Math.cos(a)).toFixed(1)}" y1="${(112+20*Math.sin(a)).toFixed(1)}" x2="${(64+30*Math.cos(a)).toFixed(1)}" y2="${(112+30*Math.sin(a)).toFixed(1)}" stroke="#cbd5e1" stroke-width="1.6" style="cursor:pointer"/>`;
        }
        ring += `<g class="mbx-hit" data-pad-key="wheel_mode_btn" data-act="wheel_mode_btn" style="cursor:pointer">
          <title>Press center white button to switch wheel to CCT (auto-reverts to Brightness after 3s idle)</title>
          <circle cx="64" cy="112" r="12" fill="#e2e8f0" stroke="#64748b" stroke-width="1.4"/>
          <text x="64" y="114.5" text-anchor="middle" fill="#0f172a" font-size="5.6" font-weight="800">CCT</text>
        </g>`;
      } else {
        // FUT007 / FUT007-B: 4-way cross D-Pad with diagonal seams & ZERO center button
        ring += `<line x1="40" y1="88" x2="88" y2="136" stroke="#64748b" stroke-width="1.3" pointer-events="none"/>
          <line x1="88" y1="88" x2="40" y2="136" stroke="#64748b" stroke-width="1.3" pointer-events="none"/>
          <circle cx="64" cy="112" r="14" fill="${p.body}" stroke="#64748b" stroke-width="1.3" pointer-events="none"/>`;
        [[64,87,'ring_bri_up','+'],[64,137,'ring_bri_down','−'],[39,112,'ring_cct_plus','C'],[89,112,'ring_cct_minus','W']].forEach(([cx,cy,act,sym]) => {
          ring += `<g class="mbx-hit" data-pad-key="${act}" data-act="${act}" style="cursor:pointer">
            <circle cx="${cx}" cy="${cy}" r="8" fill="transparent"/>
            <text x="${cx}" y="${cy + 2.4}" text-anchor="middle" fill="#f8fafc" font-size="7.5" font-weight="900">${sym}</text>
          </g>`;
        });
      }
      let zCols = '';
      for(let z=1; z<=4; z++){
        const dy = (z===1 || z===4) ? 164 : 174;
        zCols += vZoneRocker(22 + (z-1)*23, dy, 16, 42, z, String(z), az===z, p);
      }
      return `<svg viewBox="0 0 128 264" width="${Math.round(128*sc)}" height="${Math.round(264*sc)}">
        <rect x="8" y="4" width="112" height="256" rx="48" fill="${p.body}" stroke="${p.bezel}" stroke-width="2.2"/>
        <g class="mbx-hit" data-act="zone_on" data-zone="0" style="cursor:pointer"><circle cx="64" cy="28" r="11" fill="${p.key}" stroke="${p.keyStr}" stroke-width="1.5"/><line x1="64" y1="23" x2="64" y2="33" stroke="${p.txt}" stroke-width="2.2" stroke-linecap="round"/></g>
        <g class="mbx-hit" data-act="zone_off" data-zone="0" style="cursor:pointer"><circle cx="64" cy="55" r="11" fill="${p.key}" stroke="${p.keyStr}" stroke-width="1.5"/><circle cx="64" cy="55" r="4.5" fill="none" stroke="${p.txt}" stroke-width="2"/></g>
        ${ring}${zCols}
        <text x="64" y="238" text-anchor="middle" fill="${p.txt}" font-size="7.5" font-weight="800">MiBOXER ${m.id}</text>
      </svg>`;
    }

    // ---------------- 14. Modern Matte-Black C5 (4-Zone) & C8 (8-Zone) ----------------
    if(m.layout === 'c_wheel'){
      const is8 = m.zones === 8;
      let zPart = '';
      if(is8){
        for(let r=0; r<4; r++){
          zPart += hZoneRocker(22, 178 + r*16.5, 38, 13.5, r*2+1, String(r*2+1), az===r*2+1, p)
                 + hZoneRocker(64, 178 + r*16.5, 38, 13.5, r*2+2, String(r*2+2), az===r*2+2, p);
        }
      } else {
        for(let z=1; z<=4; z++) zPart += vZoneRocker(22 + (z-1)*21.5, 176, 15.5, 44, z, String(z), az===z, p);
      }
      return `<svg viewBox="0 0 124 282" width="${Math.round(124*sc)}" height="${Math.round(282*sc)}">
        ${sharedDefs(u)}
        <rect x="10" y="4" width="104" height="274" rx="12" fill="${p.body}" stroke="${p.bezel}" stroke-width="2.2"/>
        ${topSpec(24, 6, 76, p)}
        ${colorRing(62, 54, 28, 13)}
        ${is8 ? `<rect x="22" y="96" width="80" height="12" rx="6" fill="${p.slot}" stroke="${p.keyStr}" stroke-width="1.3"/>
                 <g class="mbx-hit" data-act="kelvin" data-dual-slider="1" data-dual-orient="h" data-val="50" style="cursor:pointer"><rect data-dual-vis="white" x="32" y="100" width="60" height="4" rx="2" fill="url(#cct_${u})"/><defs><linearGradient id="c8sat_${u}" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#ffffff"/><stop offset="52%" data-sat-mid="1" stop-color="#f472b6"/><stop offset="100%" data-sat-vivid="1" stop-color="#ec4899"/></linearGradient></defs><g data-dual-vis="color" style="display:none"><rect x="32" y="100" width="60" height="4" rx="2" fill="url(#c8sat_${u})"/></g></g>` : ''}
        <rect x="22" y="${is8?115:104}" width="80" height="12" rx="6" fill="${p.slot}" stroke="${p.keyStr}" stroke-width="1.3"/>
        <rect class="mbx-hit" data-act="brightness" data-val="80" x="32" y="${is8?119:108}" width="58" height="4" rx="2" fill="${p.txt}" style="cursor:pointer"/>
        ${keyBox(22, 136, 24, 15, 'ON', 'zone_on', p, {zone:0, fs:7})}
        ${keyBox(50, 136, 24, 15, 'W', 'set_white', p, {fs:7})}
        ${keyBox(78, 136, 24, 15, 'OFF', 'zone_off', p, {zone:0, fs:7})}
        ${keyBox(22, 154, 24, 15, is8?'S-':'S-/◐', 'mode_speed_down', p, {fs:6.8})}
        ${keyBox(50, 154, 24, 15, 'M', 'mode', p, {fs:7})}
        ${keyBox(78, 154, 24, 15, is8?'S+':'S+/⊕', 'mode_speed_up', p, {fs:6.8})}
        ${zPart}
        <text x="62" y="262" text-anchor="middle" fill="${p.txt}" font-size="7" font-weight="700">MiBOXER ${m.id}</text>
      </svg>`;
    }

    // ---------------- 15. Minimalist Vertical Slot Remotes: C4 (RGB Black), C3 (CCT White), C3P (12-Dot Dimmer White) ----------------
    if(m.layout === 'c_slot'){
      const isC3 = String(m.id || '').toUpperCase().startsWith('C3');
      const sliderTitle = isC3 ? '<title>Blue/Green LED above slider = Brightness (1–100%) · Orange LED above slider = CCT Kelvin (2700K–6500K)</title>' : '';
      let track = '';
      if(m.kind === 'rgb') track = `<rect class="mbx-hit" data-pad-key="slot_slider" data-act="hue" data-val="180" x="50" y="44" width="16" height="82" rx="4" fill="transparent" style="cursor:pointer"/><rect x="56" y="44" width="4" height="82" rx="2" fill="url(#vrgb_${u})" pointer-events="none"/>`;
      else if(m.kind === 'cct') track = `<rect class="mbx-hit" data-pad-key="slot_slider" data-act="kelvin" data-val="50" x="50" y="44" width="16" height="82" rx="4" fill="transparent" style="cursor:pointer">${sliderTitle}</rect><rect x="56" y="44" width="4" height="82" rx="2" fill="url(#vcct_${u})" pointer-events="none"/>`;
      else {
        track = `<rect class="mbx-hit" data-pad-key="slot_slider" data-act="brightness" data-val="50" x="50" y="44" width="16" height="82" rx="4" fill="transparent" style="cursor:pointer"/>`;
        for(let i=0; i<12; i++) track += `<circle cx="58" cy="${46+i*7}" r="1.5" fill="${p.txt}" opacity="${(0.3+i*0.06).toFixed(2)}" pointer-events="none"/>`;
      }
      return `<svg viewBox="0 0 116 268" width="${Math.round(116*sc)}" height="${Math.round(268*sc)}">
        ${sharedDefs(u)}
        <rect x="14" y="6" width="88" height="256" rx="14" fill="${p.body}" stroke="${p.bezel}" stroke-width="2.2"/>
        ${topSpec(30, 8, 56, p)}
        <rect x="46" y="28" width="24" height="114" rx="12" fill="${p.slot}" stroke="${p.keyStr}" stroke-width="1.5"/>
        ${(isC3 || m.kind === 'rgb') ? `<circle data-vsm-led="1" cx="58" cy="21" r="3.2" fill="${m.kind === 'rgb' ? '#22c55e' : '#0ea5e9'}" stroke="${p.keyStr}" stroke-width="0.9" pointer-events="none"><title>${m.kind === 'rgb' ? 'Green=Brightness · Red=RGB Hue · Orange=CCT Kelvin' : 'Blue/Green LED = Brightness Mode · Orange LED = CCT Kelvin Mode'}</title></circle>` : ''}
        <text x="58" y="39" text-anchor="middle" fill="${p.txt}" font-size="7.5">☀</text>
        ${track}
        <text x="58" y="137" text-anchor="middle" fill="${p.mut}" font-size="5.5">☀</text>
        <rect x="33" y="156" width="50" height="18" rx="9" fill="${p.key}" stroke="${p.keyStr}" stroke-width="1.5"/>
        <text class="mbx-hit" data-pad-key="on" data-act="on" x="45" y="167.5" text-anchor="middle" fill="${p.txt}" font-size="7" font-weight="800" style="cursor:pointer">${isC3 ? '<title>ON / Short press while ON to toggle Brightness (Blue/Green LED) ↔ CCT (Orange LED)</title>' : ''}ON</text>
        <text class="mbx-hit" data-pad-key="off" data-act="off" x="71" y="167.5" text-anchor="middle" fill="${p.txt}" font-size="7" font-weight="800" style="cursor:pointer">OFF</text>
        <text x="58" y="242" text-anchor="middle" fill="${p.txt}" font-size="7.5" font-weight="800">MiBOXER ${m.id}</text>
      </svg>`;
    }

    // ---------------- 16. C1 (5-Diamond X-Pad + 4 Full-Width Horizontal Zone Bars) & C12 (LED + Scroll Wheel) ----------------
    if(m.layout === 'c1'){
      const dm = (cx,cy,lbl,act,pk,ttl='') => `<g class="mbx-hit" data-pad-key="${pk}" data-act="${act}" style="cursor:pointer">
        ${ttl ? `<title>${ttl}</title>` : ''}
        <polygon points="${cx},${cy-11} ${cx+14},${cy} ${cx},${cy+11} ${cx-14},${cy}" fill="${p.key}" stroke="${p.keyStr}" stroke-width="1.5"/>
        <text x="${cx}" y="${cy+2.8}" text-anchor="middle" fill="${p.txt}" font-size="7" font-weight="800" pointer-events="none">${lbl}</text>
      </g>`;
      let bars = '';
      for(let z=1; z<=4; z++) bars += hZoneRocker(24, 114 + (z-1)*20, 72, 15, z, String(z), az===z, p);
      return `<svg viewBox="0 0 120 272" width="${Math.round(120*sc)}" height="${Math.round(272*sc)}">
        <rect x="14" y="6" width="92" height="260" rx="14" fill="${p.body}" stroke="${p.bezel}" stroke-width="2.2"/>
        ${topSpec(30, 8, 60, p)}
        ${keyBox(24, 26, 33, 16, 'ON', 'zone_on', p, {zone:0, fs:7.5, padKey:'on'})}
        ${keyBox(63, 26, 33, 16, 'OFF', 'zone_off', p, {zone:0, fs:7.5, padKey:'off'})}
        ${dm(40, 62, '◐-', 'kelvin', 'cct_warm', 'Warmer White')}${dm(80, 62, '⊕+', 'kelvin', 'cct_cool', 'Cooler White')}
        ${dm(60, 76, 'S1', 'scene_1', 'scene_1', 'Scene 1 (S1) — Short: Activate · Hold 3s: Save')}
        ${dm(40, 90, '☀-', 'brightness', 'bri_down', 'Brightness −')}${dm(80, 90, '☀+', 'brightness', 'bri_up', 'Brightness +')}
        ${bars}
        <text x="60" y="246" text-anchor="middle" fill="${p.txt}" font-size="7.5" font-weight="800">MiBOXER C1</text>
      </svg>`;
    }

    if(m.layout === 'c12'){
      return `<svg viewBox="0 0 120 272" width="${Math.round(120*sc)}" height="${Math.round(272*sc)}">
        <rect x="14" y="6" width="92" height="260" rx="14" fill="${p.body}" stroke="${p.bezel}" stroke-width="2.2"/>
        ${topSpec(30, 8, 60, p)}
        <rect x="38" y="26" width="44" height="18" rx="2.5" fill="#0f172a" stroke="${p.keyStr}" stroke-width="1.4"/>
        <text x="60" y="39.5" text-anchor="middle" fill="#fb923c" font-family="monospace" font-size="12" font-weight="800">100%</text>
        <!-- Recessed Vertical Grooved Scroll Wheel -->
        <ellipse cx="60" cy="76" rx="14" ry="27" fill="${p.slot}" stroke="${p.keyStr}" stroke-width="1.5"/>
        <rect class="mbx-hit" data-act="brightness" data-val="85" x="51.5" y="56" width="17" height="40" rx="6" fill="${p.b?'#334155':'#cbd5e1'}" stroke="${p.keyStr}" stroke-width="1.6" style="cursor:pointer"/>
        ${[61,66,71,76,81,86,91].map(y=>`<line x1="53.5" y1="${y}" x2="66.5" y2="${y}" stroke="${p.txt}" stroke-width="1.2" opacity="0.65" pointer-events="none"/>`).join('')}
        <!-- 3 Dual-Button Pills (Interactive ON/OFF + Zones 1..4) -->
        ${keyBox(34, 116, 25, 16, 'ON', 'on', p, {rx:8, fs:6.8})}
        ${keyBox(61, 116, 25, 16, 'OFF', 'off', p, {rx:8, fs:6.8})}
        ${keyBox(34, 138, 25, 16, '1', 'zone', p, {zone:1, rx:8, fs:7})}
        ${keyBox(61, 138, 25, 16, '2', 'zone', p, {zone:2, rx:8, fs:7})}
        ${keyBox(34, 160, 25, 16, '3', 'zone', p, {zone:3, rx:8, fs:7})}
        ${keyBox(61, 160, 25, 16, '4', 'zone', p, {zone:4, rx:8, fs:7})}
        <text x="60" y="246" text-anchor="middle" fill="${p.txt}" font-size="7.5" font-weight="800">MiBOXER C12</text>
      </svg>`;
    }

    // ---------------- 17. Y1 / Y2 / Y3 Vertical Desk Stand Remotes ----------------
    if(m.layout === 'y_desk'){
      let vbars = '';
      for(let i=0; i<22; i++){
        const y = 34 + i*4.3;
        if(m.kind === 'y1'){
          vbars += `<rect class="mbx-hit" data-act="brightness" x="54" y="${y}" width="16" height="2.6" fill="${p.txt}" opacity="${(1-i*0.032).toFixed(2)}" style="cursor:pointer"/>`;
        } else if(m.kind === 'y2'){
          vbars += `<rect class="mbx-hit" data-act="kelvin" x="36" y="${y}" width="15" height="2.6" fill="${i<11?'#38bdf8':'#facc15'}" style="cursor:pointer"/>`;
          vbars += `<rect class="mbx-hit" data-act="brightness" x="73" y="${y}" width="15" height="2.6" fill="${p.txt}" opacity="${(1-i*0.032).toFixed(2)}" style="cursor:pointer"/>`;
        } else {
          vbars += `<rect class="mbx-hit" data-act="hue" x="28" y="${y}" width="14" height="2.6" fill="hsl(${i*16},85%,55%)" style="cursor:pointer"/>`;
          vbars += `<rect class="mbx-hit" data-act="kelvin" x="55" y="${y}" width="14" height="2.6" fill="${i<11?'#38bdf8':'#facc15'}" style="cursor:pointer"/>`;
          vbars += `<rect class="mbx-hit" data-act="brightness" x="82" y="${y}" width="14" height="2.6" fill="${p.txt}" opacity="${(1-i*0.032).toFixed(2)}" style="cursor:pointer"/>`;
        }
      }
      let zCols = '';
      for(let z=1; z<=3; z++) zCols += vZoneRocker(24 + (z-1)*30, 192, 18, 42, z, String(z), az===z, p);
      return `<svg viewBox="0 0 124 268" width="${Math.round(124*sc)}" height="${Math.round(268*sc)}">
        <rect x="12" y="6" width="100" height="256" rx="6" fill="${p.body}" stroke="${p.bezel}" stroke-width="2.2"/>
        ${topSpec(20, 8, 84, p)}
        <rect x="57" y="16" width="10" height="3" rx="1.5" fill="${p.keyStr}"/>
        ${vbars}
        ${keyBox(24, 142, 22, 15, 'ON', 'zone_on', p, {zone:0, fs:7})}
        ${m.kind==='y3' ? keyBox(51, 142, 22, 15, 'W', 'set_white', p, {fs:7}) : ''}
        ${keyBox(78, 142, 22, 15, 'OFF', 'zone_off', p, {zone:0, fs:7})}
        ${keyBox(24, 164, 22, 15, m.kind==='y3'?'S-/◐':'1␣', 'mode', p, {fs:6.8})}
        ${keyBox(51, 164, 22, 15, m.kind==='y3'?'M':'2␣', 'mode', p, {fs:7})}
        ${keyBox(78, 164, 22, 15, m.kind==='y3'?'S+/⊕':'3␣', 'mode', p, {fs:6.8})}
        ${zCols}
        <text x="62" y="252" text-anchor="middle" fill="${p.txt}" font-size="7" font-weight="800">MiBOXER ${m.id}</text>
      </svg>`;
    }

    // ---------------- 18. S2 / S2W+ / S1 / S1W+ / FUT087 Touch Pucks (White & Black) ----------------
    if(m.layout === 's_puck' || m.layout === 'fut087'){
      if(m.layout === 'fut087'){
        return `<svg viewBox="0 0 190 190" width="${Math.round(190*sc)}" height="${Math.round(190*sc)}">
          <circle cx="95" cy="95" r="85" fill="${p.body}" stroke="${p.bezel}" stroke-width="2.5"/>
          <path class="mbx-hit" data-act="brightness" data-val="80" d="M 48 148 A 68 68 0 1 1 142 148" fill="none" stroke="${p.b?'#94a3b8':'#475569'}" stroke-width="7" stroke-linecap="round" style="cursor:pointer"/>
          <g data-rotary-knob="cap" data-rotary-dial="1" data-pad-key="knob_center" data-act="brightness" style="cursor:grab;transform-origin:95px 95px;">
            <rect data-knob-notch="1" x="93.5" y="21" width="3" height="9" rx="1.5" fill="#0284c7" pointer-events="none"/>
            <circle cx="95" cy="95" r="52" fill="transparent" pointer-events="none"/>
          </g>
          <text x="58" y="162" fill="${p.txt}" font-size="8">☀</text><text x="126" y="163" fill="${p.txt}" font-size="11">☀</text>
          <circle cx="95" cy="95" r="52" fill="${p.glass}" stroke="${p.keyStr}" stroke-width="1.6"/>
          ${keyBox(67, 62, 56, 22, 'ON', 'on', p, {rx:11, fs:9})}
          ${keyBox(67, 102, 56, 22, 'OFF', 'off', p, {rx:11, fs:9})}
          <text x="95" y="140" text-anchor="middle" fill="${p.mut}" font-size="7.5" font-weight="800">MiBOXER®</text>
        </svg>`;
      }
      const isS2 = m.kind === 's2';
      const arcStroke = isS2 ? `url(#hrgb_${u})` : `url(#cct_${u})`;
      const upperArc = m.multi
        ? `<path class="mbx-hit" data-pad-key="touch_ring" data-act="${isS2?'hue':'kelvin'}" data-label="Capacitive Touch-Ring" d="M 28 104 A 68 68 0 1 1 162 104" fill="none" stroke="${arcStroke}" stroke-width="9.5" stroke-linecap="round" style="cursor:pointer"/>
           <path d="M 30 112 A 68 68 0 0 0 160 112" fill="none" stroke="#334155" stroke-width="13" stroke-linecap="round"/>
           ${[['All',0,42,138],['1',1,66,158],['2',2,95,165],['3',3,124,158],['4',4,148,138]].map(([l,z,x,y])=>
             `<text class="mbx-hit" data-pad-key="zone_${z}" data-act="zone" data-zone="${z}" x="${x}" y="${y}" text-anchor="middle" fill="${az===z?'#38bdf8':'#f8fafc'}" font-size="8" font-weight="800" style="cursor:pointer">${l}</text>`
           ).join('')}`
        : `<path class="mbx-hit" data-pad-key="touch_ring" data-act="${isS2?'hue':'kelvin'}" data-label="Capacitive Touch-Ring" d="M 46 146 A 68 68 0 1 1 144 146" fill="none" stroke="${arcStroke}" stroke-width="9" stroke-linecap="round" style="cursor:pointer"/>
           <text x="55" y="160" fill="${p.mut}" font-size="7.5">☀</text><text x="128" y="161" fill="${p.txt}" font-size="10">☀</text>`;

      const pk = (x,y,r=12) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${p.key}" stroke="${p.keyStr}" stroke-width="1.2" pointer-events="none"/>`;
      const centerBtns = isS2
        ? `${pk(76,71,12)}${pk(114,71,12)}${pk(66,100,12)}${pk(124,100,12)}${pk(95,125,12)}
           <text class="mbx-hit" data-pad-key="on" data-act="on" data-label="ON" x="76" y="74" text-anchor="middle" fill="${p.txt}" font-size="8.5" font-weight="800" style="cursor:pointer">ON</text>
           <text class="mbx-hit" data-pad-key="off" data-act="off" data-label="OFF" x="114" y="74" text-anchor="middle" fill="${p.txt}" font-size="8.5" font-weight="800" style="cursor:pointer">OFF</text>
           <text class="mbx-hit" data-pad-key="mode_bri" data-act="mode_bri" data-label="☀ Brightness Mode (0 RF local latch)" x="66" y="103" text-anchor="middle" fill="${p.txt}" font-size="10.5" style="cursor:pointer"><title>☀ Resets Touch-Ring to Brightness mode (0 RF on tap)</title>☀</text>
           <text class="mbx-hit" data-pad-key="mode_rgb_sat" data-act="mode_rgb_sat" data-label="🎨 RGB / Sat Mode (1× Hue · 2× Sat)" x="124" y="103" text-anchor="middle" fill="${p.txt}" font-size="9.5" style="cursor:pointer"><title>🎨 1× press = RGB Hue ring · 2× press = RGB Saturation ring</title>🎨</text>
           <text class="mbx-hit" data-pad-key="set_white" data-act="set_white" data-label="W — White &amp; CCT Mode Latch" x="95" y="128" text-anchor="middle" fill="${p.txt}" font-size="8.5" font-weight="800" style="cursor:pointer"><title>W transmits White mode AND latches Touch-Ring to CCT Kelvin</title>W</text>`
        : `${pk(95,65,12)}${pk(66,96,12)}${pk(124,96,12)}${pk(95,125,12)}
           <text class="mbx-hit" data-pad-key="on" data-act="on" data-label="ON" x="95" y="68" text-anchor="middle" fill="${p.txt}" font-size="8.5" font-weight="800" style="cursor:pointer">ON</text>
           <text class="mbx-hit" data-pad-key="bri_key" data-act="bri_key" data-label="DIM Brightness Mode (0 RF local latch)" x="66" y="99" text-anchor="middle" fill="${p.txt}" font-size="7.5" font-weight="800" style="cursor:pointer"><title>DIM resets Touch-Ring to Brightness mode (0 RF on tap)</title>DIM</text>
           <text class="mbx-hit" data-pad-key="cct_key" data-act="cct_key" data-label="CCT — White &amp; CCT Mode Latch" x="124" y="99" text-anchor="middle" fill="${p.txt}" font-size="7.5" font-weight="800" style="cursor:pointer"><title>CCT transmits White mode AND latches Touch-Ring to CCT Kelvin</title>CCT</text>
           <text class="mbx-hit" data-pad-key="off" data-act="off" data-label="OFF" x="95" y="128" text-anchor="middle" fill="${p.txt}" font-size="8.5" font-weight="800" style="cursor:pointer">OFF</text>`;

      return `<svg viewBox="0 0 190 190" width="${Math.round(190*sc)}" height="${Math.round(190*sc)}">
        ${sharedDefs(u)}
        <circle cx="95" cy="95" r="85" fill="${p.body}" stroke="${p.bezel}" stroke-width="2.5"/>
        ${upperArc}
        <circle cx="95" cy="95" r="50" fill="${p.glass}" stroke="${p.keyStr}" stroke-width="1.6"/>
        ${centerBtns}
      </svg>`;
    }

    // ---------------- 19. K6 / K5 Display Knobs, K0 / K0S, K3 / K3S, K2 / K2S, K1 ----------------
    if(m.layout === 'k6' || m.layout === 'k5' || m.layout === 'k_display'){
      const isK6 = m.layout === 'k6' || m.kind === 'k6';
      const uRing = `${String(m.id||'k').replace(/[^a-zA-Z0-9]/g,'')}_${Math.random().toString(36).slice(2,6)}`;
      // Thin metallic silver-grey turnable outer ring (#b8c2d1 <-> #7c879b) with 48 subtle knurl ticks
      let knurl = '';
      for (let i = 0; i < 48; i++) {
        const a = (i * 7.5 - 90) * Math.PI / 180;
        knurl += `<line x1="${(100 + 87.8 * Math.cos(a)).toFixed(1)}" y1="${(100 + 87.8 * Math.sin(a)).toFixed(1)}" x2="${(100 + 94.6 * Math.cos(a)).toFixed(1)}" y2="${(100 + 94.6 * Math.sin(a)).toFixed(1)}" stroke="${i % 2 === 0 ? '#e2e8f0' : '#475569'}" stroke-width="1.05" opacity="${i % 2 === 0 ? '0.62' : '0.45'}" pointer-events="none"/>`;
      }
      const uBracketBtn = (num) => `<g pointer-events="none">
        <text x="0" y="1" text-anchor="middle" fill="#f1f5f9" font-size="9.2" font-weight="700">${num}</text>
        <path d="M -6.2 2.4 L -6.2 5.2 L 6.2 5.2 L 6.2 2.4" fill="none" stroke="#e2e8f0" stroke-width="1.2" stroke-linejoin="round"/>
      </g>`;
      const sunIcon = `<g pointer-events="none" stroke="#f1f5f9" stroke-width="1.25" stroke-linecap="round">
        <circle cx="0" cy="0" r="3.4" fill="none"/>
        <line x1="0" y1="-6.4" x2="0" y2="-5.1"/><line x1="0" y1="5.1" x2="0" y2="6.4"/>
        <line x1="-6.4" y1="0" x2="-5.1" y2="0"/><line x1="5.1" y1="0" x2="6.4" y2="0"/>
        <line x1="-4.5" y1="-4.5" x2="-3.6" y2="-3.6"/><line x1="3.6" y1="3.6" x2="4.5" y2="4.5"/>
        <line x1="4.5" y1="-4.5" x2="3.6" y2="-3.6"/><line x1="-3.6" y1="3.6" x2="-4.5" y2="4.5"/>
      </g>`;
      const cctIcon = `<g pointer-events="none">
        <rect x="-8.5" y="-4.6" width="17" height="9.2" rx="4.6" fill="#f1f5f9"/>
        <text x="0" y="2.3" text-anchor="middle" fill="#111827" font-size="6.1" font-weight="800" font-family="ui-sans-serif,system-ui">CCT</text>
      </g>`;
      const paletteIcon = `<g pointer-events="none">
        <path d="M -5.8 0.5 C -6 -3.8 -2.2 -6.2 2 -5.5 C 5.5 -4.9 6.6 -1.4 4.8 1.2 C 3.9 2.4 2.3 1.7 2.0 3.0 C 1.7 4.4 2.7 5.8 0.8 6.1 C -3.2 6.6 -5.7 3.8 -5.8 0.5 Z" fill="none" stroke="#f1f5f9" stroke-width="1.2"/>
        <circle cx="-2.2" cy="-2.2" r="0.95" fill="#f1f5f9"/><circle cx="1.2" cy="-2.8" r="0.95" fill="#f1f5f9"/>
        <circle cx="-3.0" cy="1.1" r="0.95" fill="#f1f5f9"/><circle cx="0.2" cy="3.1" r="1.05" fill="#f1f5f9"/>
      </g>`;
      const satIcon = `<g pointer-events="none">
        <circle cx="0" cy="0" r="5.6" fill="none" stroke="#f1f5f9" stroke-width="1.25"/>
        <path d="M 0 -5.6 A 5.6 5.6 0 0 0 0 5.6 Z" fill="#f1f5f9"/>
      </g>`;
      const modeIcon = `<text x="0" y="4" text-anchor="middle" fill="#f1f5f9" font-size="11.2" font-weight="700" pointer-events="none">M</text>`;
      const pwrIcon = `<g pointer-events="none" stroke="#f8fafc" stroke-width="1.9" stroke-linecap="round" fill="none">
        <path d="M -6.4 -5.1 A 9 9 0 1 0 6.4 -5.1"/>
        <line x1="0" y1="-9.4" x2="0" y2="-1.2"/>
      </g>`;
      const btn = (key, act, label, title, cx, cy, inner, r = 13, extra = '') => `
        <g class="mbx-hit" data-pad-key="${key}" data-act="${act}" data-label="${label}" ${extra} transform="translate(${cx},${cy})" style="cursor:pointer">
          <title>${title}</title>
          <circle cx="0" cy="0" r="${r}" fill="rgba(255,255,255,0.06)" stroke="#8b9bb4" stroke-width="1.2"/>
          ${inner}
        </g>`;
      const faceButtons = isK6
        ? [
            btn('btn_power', 'on', 'Power (⏻)', 'Short: ON/OFF · 6× after power-on: Link · Hold(OFF): Night Light', 100, 108, pwrIcon, 16.5),
            btn('bri_mode_rotate', 'brightness', 'Brightness Mode (☀)', 'Short press, then rotate silver ring for Brightness (0–100%)', 56, 78, sunIcon, 12.2),
            btn('cct_mode_rotate', 'kelvin', 'CCT Mode (CCT)', 'Short press, then rotate silver ring for CCT (18–100 ×100K)', 144, 78, cctIcon, 12.2),
            btn('rgb_mode_rotate', 'hue', 'RGB Hue Mode (🎨)', 'Short press, then rotate silver ring for RGB Hue (0–359° wrap)', 48, 118, paletteIcon, 12.2),
            btn('sat_mode_rotate', 'saturation', 'Saturation Mode (◐)', 'Short press, then rotate silver ring for Col Sat (0–100%)', 152, 118, satIcon, 12.2),
            btn('dynamic_mode', 'mode', 'Dynamic Mode (M)', 'Short press to cycle 9 dynamic modes', 72, 154, modeIcon, 12.0),
            btn('scene_1', 'scene', 'Scene 1 (1␣)', 'Short press: Recall Scene 1 · Long press 3s: Save Scene 1', 128, 154, uBracketBtn('1'), 12.0, 'data-scene="1"')
          ].join('')
        : [
            btn('btn_power', 'on', 'Power (⏻)', 'Short: All ON/OFF · 6× after power-on: Link', 100, 108, pwrIcon, 16.5),
            btn('bri_mode_rotate', 'brightness', 'Brightness Mode (☀)', 'Short press, then rotate silver ring for Brightness (0–100%)', 56, 78, sunIcon, 12.2),
            btn('cct_mode_rotate', 'kelvin', 'CCT Mode (CCT)', 'Short press, then rotate silver ring for CCT (18–100 ×100K)', 144, 78, cctIcon, 12.2),
            btn('zone_1', 'zone', 'Scene 1 / Zone 1 (1␣)', 'SCE: Recall/3s Save Scene 1 · ZON: Zone 1 ON/OFF (1+4 3s = SCE, 2+3 3s = ZON)', 48, 118, uBracketBtn('1'), 12.2, 'data-zone="1"'),
            btn('zone_4', 'zone', 'Scene 4 / Zone 4 (4␣)', 'SCE: Recall/3s Save Scene 4 · ZON: Zone 4 ON/OFF', 152, 118, uBracketBtn('4'), 12.2, 'data-zone="4"'),
            btn('zone_2', 'zone', 'Scene 2 / Zone 2 (2␣)', 'SCE: Recall/3s Save Scene 2 · ZON: Zone 2 ON/OFF', 72, 154, uBracketBtn('2'), 12.0, 'data-zone="2"'),
            btn('zone_3', 'zone', 'Scene 3 / Zone 3 (3␣)', 'SCE: Recall/3s Save Scene 3 · ZON: Zone 3 ON/OFF', 128, 154, uBracketBtn('3'), 12.0, 'data-zone="3"')
          ].join('');
      const kModes = isK6 ? ['BRI', 'CCT', 'HUE', 'SAT'] : ['BRI', 'CCT'];
      const kModeHtml = kModes.map((mk, idx) => {
        const mx = isK6 ? (80.5 + idx * 13) : (90 + idx * 20);
        const isDef = mk === 'BRI';
        return `<text data-k6-mode="${mk}" x="${mx}" y="53.6" text-anchor="middle" fill="${isDef ? '#ff8c1a' : '#475569'}" font-family="ui-monospace,Consolas,monospace" font-size="4.4" font-weight="800">${mk}</text>`;
      }).join('');
      return `<svg viewBox="0 0 200 200" width="${Math.round(200*sc)}" height="${Math.round(200*sc)}" data-k6-dial="${isK6 ? 'k6' : 'k5'}">
        <defs>
          <linearGradient id="ksil_${uRing}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#b8c2d1"/>
            <stop offset="50%" stop-color="#94a3b8"/>
            <stop offset="100%" stop-color="#7c879b"/>
          </linearGradient>
          <radialGradient id="dial_${uRing}" cx="45%" cy="35%" r="68%">
            <stop offset="0%" stop-color="#242933"/>
            <stop offset="68%" stop-color="#181d27"/>
            <stop offset="100%" stop-color="#10141c"/>
          </radialGradient>
        </defs>
        <g data-k6-outer-ring="1" data-rotary-ring="1" class="mbx-hit" data-pad-key="rotary_ring" data-act="rotary_ring" data-label="Outer Metallic Silver Rotary Ring" style="cursor:grab;transform-origin:100px 100px;transition:transform 0.14s ease-out;">
          <title>Outer Silver Rotary Ring — Turn CW/CCW to adjust active mode (Bri / CCT${isK6 ? ' / Hue 0–359° / Col Sat' : ''})</title>
          <circle cx="100" cy="100" r="91.5" fill="none" stroke="url(#ksil_${uRing})" stroke-width="7.8"/>
          <circle cx="100" cy="100" r="95.4" fill="none" stroke="#7c879b" stroke-width="1" pointer-events="none"/>
          <circle cx="100" cy="100" r="87.6" fill="none" stroke="#b8c2d1" stroke-width="0.9" opacity="0.85" pointer-events="none"/>
          ${knurl}
          <rect data-rotary-pointer="1" x="98.6" y="5.6" width="2.8" height="6.2" rx="1.2" fill="#ff8c1a" stroke="#7c2d12" stroke-width="0.5" pointer-events="none"/>
        </g>
        <g data-rotary-face="stationary" style="transform:rotate(0deg);transform-origin:100px 100px;">
          <circle cx="100" cy="100" r="84" fill="url(#dial_${uRing})" stroke="#475569" stroke-width="1.2" pointer-events="none"/>
          <circle data-led-indicator="1" cx="100" cy="19.5" r="2.2" fill="#475569" stroke="#1e293b" stroke-width="0.6" pointer-events="none"/>
          <g data-k6-digital-screen="1" pointer-events="none" style="transition:opacity 0.24s ease;">
            <rect data-k6-halo="1" data-status-led-bar="1" x="70" y="25" width="60" height="31" rx="6" fill="#090c12" stroke="#ff8c1a" stroke-width="0.85" opacity="0.96"/>
            <g data-led-screen="1" style="transition:opacity 0.22s ease;">
              <text data-k6-digits="1" x="100" y="43.5" text-anchor="middle" fill="#ff8c1a" font-family="ui-monospace,'SF Mono',Consolas,monospace" font-size="14.2" font-weight="800" letter-spacing="0.35" style="font-variant-numeric:tabular-nums;">100%</text>
              <text data-k6-unit="1" x="126.5" y="43" text-anchor="end" fill="#ff8c1a" font-family="ui-monospace,Consolas,monospace" font-size="4.4" font-weight="800"></text>
            </g>
            <g data-k6-modes="1" style="transition:opacity 0.22s ease;">${kModeHtml}</g>
          </g>
          ${faceButtons}
          <text x="100" y="176" text-anchor="middle" fill="#94a3b8" font-size="6.4" font-weight="800" pointer-events="none">MiBOXER® ${isK6 ? 'K6' : 'K5'}</text>
        </g>
      </svg>`;
    }

    // IEC 60417-5009 Standby Power Symbol: gap + straight vertical stem strictly at 12 o'clock
    function iecPowerIcon(cx, cy, r, stroke, sw, op, gapDeg, stemBotMult) {
      const a = (gapDeg === undefined ? 30 : gapDeg) * Math.PI / 180;
      const sx = (cx + r * Math.sin(a)).toFixed(2);
      const sy = (cy - r * Math.cos(a)).toFixed(2);
      const ex = (cx - r * Math.sin(a)).toFixed(2);
      const ey = (cy - r * Math.cos(a)).toFixed(2);
      const yTop = (cy - r * 1.26).toFixed(2);
      const yBot = (cy - r * (stemBotMult === undefined ? 0.15 : stemBotMult)).toFixed(2);
      return `<g data-iec-power="1" opacity="${op === undefined ? 1 : op}" pointer-events="none">`
        + `<path d="M ${sx} ${sy} A ${r} ${r} 0 1 1 ${ex} ${ey}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round"/>`
        + `<line data-power-stem="1" x1="${cx}" y1="${yTop}" x2="${cx}" y2="${yBot}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round"/>`
        + `</g>`;
    }

    // Stationary 12-tick clock bezel guide around rotary cavity (12/3/6/9 emphasized)
    function clockBezelTicks(cx, cy, rIn, rOut, stroke, extraAttr) {
      let s = `<g data-clock-bezel="1"${extraAttr ? ' ' + extraAttr : ''} pointer-events="none">`;
      for (let i = 0; i < 12; i++) {
        const a = (i * 30 - 90) * Math.PI / 180;
        const maj = i % 3 === 0;
        const ri = maj ? rIn - 1.2 : rIn;
        const ro = maj ? rOut + 1.5 : rOut;
        s += `<line x1="${(cx + ri * Math.cos(a)).toFixed(1)}" y1="${(cy + ri * Math.sin(a)).toFixed(1)}" x2="${(cx + ro * Math.cos(a)).toFixed(1)}" y2="${(cy + ro * Math.sin(a)).toFixed(1)}" stroke="${stroke}" stroke-width="${maj ? 1.8 : 1.0}" opacity="${maj ? 0.78 : 0.36}" stroke-linecap="round"/>`;
      }
      return s + '</g>';
    }

    if(m.layout === 'k0'){
      const isZone = Boolean(m.zonesMode);
      const isWhiteK0 = String(m.finish || '').toLowerCase() === 'white';
      const qBadges = (opts && opts.quadrantBadges) || {};
      const fPads = (opts && opts.facia && opts.facia.pads) || {};
      const escQ = (s) => String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
      const silkCol = isWhiteK0 ? '#334155' : '#aeb4bc';
      const brandCol = isWhiteK0 ? '#64748b' : '#9ea4ac';
      const grooveFill = isWhiteK0 ? '#cbd5e1' : '#151618';
      const grooveLip = isWhiteK0 ? '#f8fafc' : '#3a3d42';
      const seamCol = isWhiteK0 ? '#cbd5e1' : '#18191c';
      const pwrStroke = isWhiteK0 ? '#334155' : '#cfd4dc';
      const bodyTop = isWhiteK0 ? '#f3f4f6' : '#2c2e31';
      const bodyBot = isWhiteK0 ? '#e5e7eb' : '#252629';
      const bodyEdge = isWhiteK0 ? '#d1d5db' : '#3f4247';
      const knobTop = isWhiteK0 ? '#f8fafc' : '#323539';
      const knobBot = isWhiteK0 ? '#e2e8f0' : '#282a2e';
      const knobEdge = isWhiteK0 ? '#cbd5e1' : '#3f4348';
      const pads = [
        { key: isZone ? 'zone_1' : 'scene_1', surfId: isZone ? 'zone_1' : 'scene_1', z:1, act: isZone ? 'zone' : 'scene_1', attr: isZone ? 'data-zone="1"' : 'data-scene="1"', num:'1', title: isZone ? 'Zone 1 — Tap: Latch / Toggle' : 'Scene 1 (Top-Left) — Tap: Activate · Hold 3s: Save', x:4, y:4, w:95, h:95, cx:30, cy:27, bx:48, by:48 },
        { key: isZone ? 'zone_2' : 'scene_2', surfId: isZone ? 'zone_2' : 'scene_2', z:2, act: isZone ? 'zone' : 'scene_2', attr: isZone ? 'data-zone="2"' : 'data-scene="2"', num:'2', title: isZone ? 'Zone 2 — Tap: Latch / Toggle' : 'Scene 2 (Top-Right) — Tap: Activate · Hold 3s: Save', x:101, y:4, w:95, h:95, cx:170, cy:27, bx:152, by:48 },
        { key: isZone ? 'zone_3' : 'scene_3', surfId: isZone ? 'zone_3' : 'scene_3', z:3, act: isZone ? 'zone' : 'scene_3', attr: isZone ? 'data-zone="3"' : 'data-scene="3"', num:'3', title: isZone ? 'Zone 3 — Tap: Latch / Toggle' : 'Scene 3 (Bottom-Left) — Tap: Activate · Hold 3s: Save', x:4, y:101, w:95, h:95, cx:29, cy:174, bx:48, by:152 },
        { key: isZone ? 'zone_4' : 'scene_4', surfId: isZone ? 'zone_4' : 'scene_4', z:4, act: isZone ? 'zone' : 'scene_4', attr: isZone ? 'data-zone="4"' : 'data-scene="4"', num:'4', title: isZone ? 'Zone 4 — Tap: Latch / Toggle' : 'Scene 4 (Bottom-Right) — Tap: Activate · Hold 3s: Save', x:101, y:101, w:95, h:95, cx:171, cy:174, bx:152, by:152 }
      ];
      const padSvg = pads.map((pd) => {
        const isActiveQ = isZone && Number(az) === pd.z;
        const rawB = qBadges[pd.z] || qBadges[String(pd.z)] || (fPads[pd.key] && fPads[pd.key].label ? { name: fPads[pd.key].label, state: fPads[pd.key].stateText || '' } : null);
        const qIsOn = Boolean(rawB && (rawB.active === true || /^●\s*ON/i.test(String(rawB.state || ''))));
        const qBgFill = qIsOn ? 'rgba(5,150,105,0.92)' : (isActiveQ ? 'rgba(14,116,144,0.88)' : 'rgba(15,23,42,0.72)');
        const qBgStroke = qIsOn ? '#6ee7b7' : (isActiveQ ? '#7dd3fc' : 'rgba(148,163,184,0.38)');
        const qStateCol = qIsOn ? '#d1fae5' : (isActiveQ ? '#bae6fd' : '#94a3b8');
        const badgeSvg = (isZone && rawB && (rawB.name || rawB.emoji || rawB.state))
          ? `<g data-quadrant-badge="${pd.z}" data-qbadge-on="${qIsOn ? '1' : '0'}" pointer-events="none"><rect data-qbadge-bg="1" x="${pd.bx - 33}" y="${pd.by - 12}" width="66" height="24" rx="6" fill="${qBgFill}" stroke="${qBgStroke}" stroke-width="${qIsOn ? '1.3' : '0.9'}"/><text data-qbadge-name="1" x="${pd.bx}" y="${pd.by - 2}" text-anchor="middle" fill="#f8fafc" font-size="6.4" font-weight="800">${escQ(((rawB.emoji ? rawB.emoji + ' ' : '') + String(rawB.name || '')).slice(0, 12))}</text><text data-qbadge-state="1" x="${pd.bx}" y="${pd.by + 7.5}" text-anchor="middle" fill="${qStateCol}" font-size="5.3" font-weight="700">${escQ(String(rawB.state || (isActiveQ ? 'ACTIVE' : '○ READY')).slice(0, 14))}</text></g>`
          : '';
        const brkD = `M ${pd.cx - 10} ${pd.cy} L ${pd.cx - 10} ${pd.cy + 6} L ${pd.cx + 10} ${pd.cy + 6} L ${pd.cx + 10} ${pd.cy}`;
        return `<g class="mbx-hit" data-surface-id="${pd.surfId}" data-pad-key="${pd.key}" data-act="${pd.act}" ${pd.attr} data-quadrant-active="${isActiveQ ? '1' : '0'}" data-label="${isZone ? 'Zone ' + pd.z : 'Scene ' + pd.z}" style="cursor:pointer"><rect x="${pd.x}" y="${pd.y}" width="${pd.w}" height="${pd.h}" rx="11" fill="${isActiveQ ? 'rgba(255,255,255,0.06)' : 'transparent'}" stroke="none" pointer-events="all"/><path data-corner-bracket="${pd.z}" d="${brkD}" fill="none" stroke="${isActiveQ ? '#ffffff' : silkCol}" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" pointer-events="none"/><text data-corner-num="${pd.z}" x="${pd.cx}" y="${pd.cy + 2.4}" text-anchor="middle" fill="${isActiveQ ? '#ffffff' : silkCol}" font-size="10.2" font-weight="600" font-family="Inter,system-ui,sans-serif" pointer-events="none">${pd.num}</text>${badgeSvg}</g>`;
      }).join('');
      const knobB = (isZone && opts && opts.knobBadge) ? (typeof opts.knobBadge === 'string' ? { zone: az, text: opts.knobBadge } : opts.knobBadge) : null;
      const knobBadgeSvg = knobB
        ? `<g data-k0s-knob-badge="1" pointer-events="none"><defs><clipPath id="k0s_kb_${u}"><rect x="66" y="89" width="68" height="22" rx="6"/></clipPath></defs><rect x="65" y="88" width="70" height="24" rx="7" fill="rgba(12,27,46,0.92)" stroke="#38bdf8" stroke-width="1"/><g clip-path="url(#k0s_kb_${u})"><text data-k0s-knob-badge-zone="1" x="100" y="96.8" text-anchor="middle" fill="#38bdf8" font-size="5.5" font-weight="800" letter-spacing="0.4">${escQ(knobB.header ? String(knobB.header).slice(0, 16) : ('Z' + String(knobB.zone || az) + ' KNOB'))}</text><text data-k0s-knob-badge-text="1" x="100" y="107.2" text-anchor="middle" fill="#f0f9ff" font-size="6.1" font-weight="800">${escQ(String(knobB.text || '').slice(0, 14))}</text></g></g>`
        : '';
      return `<svg viewBox="0 0 200 200" width="${Math.round(200*sc)}" height="${Math.round(200*sc)}" data-k0-layout="${isZone ? 'k0s' : 'k0'}" data-k0-variant="${isZone ? '4z_split_rocker' : '4scene_split_rocker'}" data-k0-rocker-geometry="split_top_bottom">
        <defs>
          <linearGradient id="k0b_${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${bodyTop}"/><stop offset="100%" stop-color="${bodyBot}"/></linearGradient>
          <linearGradient id="k0k_${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${knobTop}"/><stop offset="100%" stop-color="${knobBot}"/></linearGradient>
        </defs>
        <rect x="4" y="4" width="192" height="192" rx="15" fill="url(#k0b_${u})" stroke="${bodyEdge}" stroke-width="1.2"/>
        <g data-k0-midline-seam="1" pointer-events="none">
          <line data-k0-seam="9h" x1="4" y1="100" x2="26" y2="100" stroke="${seamCol}" stroke-width="1.15"/>
          <line data-k0-seam="3h" x1="174" y1="100" x2="196" y2="100" stroke="${seamCol}" stroke-width="1.15"/>
          <rect data-k0-groove="left" x="26" y="97.4" width="23" height="5.2" rx="2.6" fill="${grooveFill}" stroke="${grooveLip}" stroke-width="0.45"/>
          <rect data-k0-groove="right" x="151" y="97.4" width="23" height="5.2" rx="2.6" fill="${grooveFill}" stroke="${grooveLip}" stroke-width="0.45"/>
        </g>
        ${padSvg}
        <circle cx="100" cy="100" r="52.2" fill="#121315" pointer-events="none"/>
        ${clockBezelTicks(100, 100, 53.5, 56.5, silkCol, 'data-k0-cal-guide="1" opacity="0" style="transition:opacity 180ms ease"')}
        ${!isZone ? `<g data-k0-surfaces="1" pointer-events="none">
          <rect class="mbx-hit" data-pad-key="rotary_turn_free" data-act="brightness" x="50" y="50" width="100" height="100" rx="50" fill="transparent" stroke="none"/>
          <rect class="mbx-hit" data-pad-key="rotary_turn_pushed" data-act="kelvin" x="54" y="54" width="92" height="92" rx="46" fill="transparent" stroke="none"/>
          <rect class="mbx-hit" data-pad-key="rotary_push_1x" data-act="on" x="66" y="66" width="68" height="68" rx="34" fill="transparent" stroke="none"/>
          <rect class="mbx-hit" data-pad-key="rotary_push_2x" data-act="double_click" x="68" y="68" width="64" height="64" rx="32" fill="transparent" stroke="none"/>
          <rect class="mbx-hit" data-pad-key="rotary_hold" data-act="night_mode" x="70" y="70" width="60" height="60" rx="30" fill="transparent" stroke="none"/>
        </g>` : ''}
        <g data-rotary-knob="cap" data-rotary-dial="1" data-pad-key="knob_center" data-act="knob_center" class="mbx-hit" style="cursor:grab;transform-origin:100px 100px;transition:transform 0.14s ease-out;">
          <circle cx="100" cy="100" r="51" fill="url(#k0k_${u})" stroke="${knobEdge}" stroke-width="0.9"/>
          ${iecPowerIcon(100, 100.5, 7.2, pwrStroke, 1.85, knobB ? 0.16 : 0.95, 34, 0.04)}
        </g>
        <rect data-led-indicator="1" data-led-hidden-rest="1" data-led-rest-fill="${isWhiteK0 ? '#cbd5e1' : '#1f2124'}" data-led-rest-opacity="${isWhiteK0 ? '0.12' : '0.05'}" x="95" y="26.1" width="10" height="5.8" rx="2.9" fill="${isWhiteK0 ? '#cbd5e1' : '#1f2124'}" opacity="${isWhiteK0 ? '0.12' : '0.05'}" pointer-events="none"/>
        ${knobBadgeSvg}
        <text x="100" y="175" text-anchor="middle" fill="${brandCol}" font-size="8.2" font-weight="600" letter-spacing="0.4" font-family="Inter,system-ui,sans-serif" pointer-events="none">MiBOXER®</text>
      </svg>`;
    }

    if(m.layout === 'k3'){
      const pwrStroke = p.b ? '#e2e8f0' : '#0f172a';
      return `<svg viewBox="0 0 200 200" width="${Math.round(200*sc)}" height="${Math.round(200*sc)}">
        ${m.square ? `<rect x="10" y="10" width="180" height="180" rx="8" fill="${p.body}" stroke="${p.bezel}" stroke-width="2.2"/>${topSpec(18, 12, 164, p)}` : ''}
        <circle cx="100" cy="100" r="64" fill="${p.glass}" stroke="${p.bezel}" stroke-width="2.2"/>
        ${clockBezelTicks(100, 100, 46, 56, p.keyStr)}
        <g data-rotary-knob="cap" data-rotary-dial="1" data-pad-key="knob_center" data-act="knob_center" class="mbx-hit" style="cursor:grab;transform-origin:100px 100px;transition:transform 0.12s ease-out;">
          <circle cx="100" cy="100" r="36" fill="${p.key}" stroke="${p.keyStr}" stroke-width="1.9"/>
          <rect data-knob-notch="1" x="98.6" y="66" width="2.8" height="7.5" rx="1.4" fill="#0284c7" pointer-events="none"/>
          ${iecPowerIcon(100, 101, 10.5, pwrStroke, 2.2, 0.95)}
        </g>
        ${m.square ? `<text x="100" y="182" text-anchor="middle" fill="${p.mut}" font-size="8" font-weight="800">MiBOXER®</text>` : ''}
      </svg>`;
    }

    if(m.layout === 'k2'){
      const rIn = 28, rOut = m.plate ? 64 : 80, rTxt = (rIn + rOut) / 2;
      const cy = 96;
      const segs = [
        { key:'ring_bri_up',    act:'brightness_up',   lbl:'DIM+',  title:"12 o'clock Bri+ (DIM+ · brightness_up)",                                a0:315, a1:405, tx:100,        ty:cy - rTxt + 3 },
        { key:'ring_cct_plus',  act:'ring_cct_plus',   lbl:'CCT+',  title:"3 o'clock CCT+ (Cooler +K / emits temperature_down · Mireds ↓)",        a0:45,  a1:135, tx:100 + rTxt, ty:cy + 3 },
        { key:'ring_bri_down',  act:'brightness_down', lbl:'DIM-',  title:"6 o'clock Bri- (DIM- · brightness_down)",                              a0:135, a1:225, tx:100,        ty:cy + rTxt + 3 },
        { key:'ring_cct_minus', act:'ring_cct_minus',  lbl:'CCT-',  title:"9 o'clock CCT- (Warmer -K / emits temperature_up · Mireds ↑)",          a0:225, a1:315, tx:100 - rTxt, ty:cy + 3 }
      ];
      const wedgeSvg = segs.map((s) => `
        <g class="mbx-hit" data-pad-key="${s.key}" data-act="${s.act}" data-label="${s.title}" style="cursor:pointer">
          <title>${s.title}</title>
          <path d="${ringWedgePath(100, cy, rIn, rOut, s.a0, s.a1)}" fill="${p.glass}" stroke="${p.keyStr}" stroke-width="1.6"/>
          <text x="${s.tx.toFixed(1)}" y="${s.ty.toFixed(1)}" text-anchor="middle" fill="${p.txt}" font-size="8.5" font-weight="800" pointer-events="none">${s.lbl}</text>
        </g>`).join('');
      return `<svg viewBox="0 0 200 200" width="${Math.round(200*sc)}" height="${Math.round(200*sc)}">
        ${m.plate ? `<rect x="10" y="10" width="180" height="180" rx="6" fill="${p.body}" stroke="${p.bezel}" stroke-width="2.2"/>${topSpec(18, 12, 164, p)}` : ''}
        <circle cx="100" cy="${cy}" r="${rOut + 1}" fill="${p.glass}" stroke="${p.bezel}" stroke-width="2.2" pointer-events="none"/>
        ${wedgeSvg}
        <g class="mbx-hit" data-rotary-knob="cap" data-rotary-dial="1" data-pad-key="btn_power" data-act="on" data-label="Center Power Button" style="cursor:grab;transform-origin:100px ${cy}px;transition:transform 0.12s ease-out;">
          <title>Center Power Button — Short: ON/OFF · Hold (OFF): Night Light</title>
          <circle cx="100" cy="${cy}" r="26" fill="${p.key}" stroke="${p.keyStr}" stroke-width="1.9"/>
          <rect data-knob-notch="1" x="98.8" y="${cy - 24}" width="2.4" height="6" rx="1.2" fill="#0284c7" pointer-events="none"/>
          ${iecPowerIcon(100, cy + 1, 9, p.b ? '#e2e8f0' : '#0f172a', 2.0, 0.95)}
        </g>
        ${m.plate ? `<text x="100" y="182" text-anchor="middle" fill="${p.mut}" font-size="8" font-weight="800" pointer-events="none">MiBOXER®</text>` : ''}
      </svg>`;
    }

    // K1 Square Minimalist Knob (cornerless 1-zone rotary puck)
    return `<svg viewBox="0 0 200 200" width="${Math.round(200*sc)}" height="${Math.round(200*sc)}" data-k1-layout="k1">
      <rect x="12" y="12" width="176" height="176" rx="10" fill="${p.body}" stroke="${p.bezel}" stroke-width="2.2"/>
      ${topSpec(22, 14, 156, p)}
      <rect data-cct-blink-led="1" data-led-indicator="1" data-led-hidden-rest="1" data-led-rest-fill="${p.b ? '#1f2124' : '#cbd5e1'}" data-led-rest-opacity="${p.b ? '0.05' : '0.12'}" x="95" y="26.1" width="10" height="5.8" rx="2.9" fill="${p.b ? '#1f2124' : '#cbd5e1'}" opacity="${p.b ? '0.05' : '0.12'}" pointer-events="none"/>
      ${clockBezelTicks(100, 96, 54, 58, p.keyStr, 'data-k0-cal-guide="1" opacity="0" style="transition:opacity 180ms ease"')}
      <g data-rotary-knob="cap" data-rotary-dial="1" data-pad-key="knob_center" data-act="knob_center" data-label="K1 Rotary Knob" class="mbx-hit" style="cursor:grab;transform-origin:100px 96px;transition:transform 0.12s ease-out;">
        <title>K1 Knob — Short: ON/OFF · Turn: Bri · Hold 3s(ON): CCT · Hold 3s(OFF): Night</title>
        <circle cx="100" cy="96" r="51" fill="${p.key}" stroke="${p.keyStr}" stroke-width="2.2"/>
        ${iecPowerIcon(100, 97.5, 13, p.b ? '#e2e8f0' : '#0f172a', 2.5, 0.96)}
      </g>
      <text x="100" y="174" text-anchor="middle" fill="${p.mut}" font-size="8.5" font-weight="800">MiBOXER®</text>
    </svg>`;
  }


// === MIBOXER_FACIA_EXTENSION_START ===
  // [PATCH_STUDIO_5_FIXES_V2_CATALOG]
  function mlrsCatalogAutoContrastInk(bgColor, fallbackDark, fallbackLight) {
    const darkInk = fallbackDark || '#0f172a';
    const lightInk = fallbackLight || '#ffffff';
    if (!bgColor || typeof bgColor !== 'string') return lightInk;
    const s = bgColor.trim().toLowerCase();
    if (!s || s === 'auto' || s === 'transparent' || s === 'none') return lightInk;
    let r = 0, g = 0, b = 0;
    const hex3 = /^#([0-9a-f]{3})$/i.exec(s);
    const hex6 = /^#([0-9a-f]{6})$/i.exec(s);
    const rgb = /^rgba?\(\s*([0-9.]+)[,\s]+([0-9.]+)[,\s]+([0-9.]+)/i.exec(s);
    if (hex3) {
      r = parseInt(hex3[1][0] + hex3[1][0], 16);
      g = parseInt(hex3[1][1] + hex3[1][1], 16);
      b = parseInt(hex3[1][2] + hex3[1][2], 16);
    } else if (hex6) {
      r = parseInt(hex6[1].slice(0, 2), 16);
      g = parseInt(hex6[1].slice(2, 4), 16);
      b = parseInt(hex6[1].slice(4, 6), 16);
    } else if (rgb) {
      r = Math.min(255, Math.max(0, parseFloat(rgb[1])));
      g = Math.min(255, Math.max(0, parseFloat(rgb[2])));
      b = Math.min(255, Math.max(0, parseFloat(rgb[3])));
    } else {
      return lightInk;
    }
    const lin = (c) => {
      const v = c / 255;
      return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    };
    const lum = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    return lum > 0.185 ? darkInk : lightInk;
  }

  function mlrsResolveSliderTrackAutoColor(o) {
    const cfg = (o && o.cfg) || {};
    const facia = (o && o.facia) || {};
    const pc = (o && o.pc) || {};
    const col = (o && o.col) || {};
    const bgImg = o && o.bgImg;
    if (cfg.sliderTrackColor && cfg.sliderTrackColor !== 'auto') return cfg.sliderTrackColor;
    if (facia.sliderTrackColor && facia.sliderTrackColor !== 'auto') return facia.sliderTrackColor;
    if (o && o.hasGfx) return '#ffffff';
    const effStyle = cfg.style || pc.st || facia.defaultPadStyle || 'keycap';
    if (effStyle === 'dark_pill') return '#ffffff';
    if (effStyle === 'light_pill') return '#0f172a';
    if (bgImg) {
      const pid = String(bgImg.presetId || '');
      const idx = Number((o && o.segIdx) || 0);
      if (/^sunflower/.test(pid)) {
        if (o && o.isRing) return '#ffffff';
        if (o && o.isSegBar) return '#0f172a';
        return '#ffffff';
      }
      if (/^perkins/.test(pid)) {
        return (idx % 2 === 0) ? '#09090b' : '#ffffff';
      }
      if (/^(env_zones|quad_accessible)/.test(pid)) {
        if (o && o.isRing) return (idx % 4 === 2) ? '#ffffff' : '#0f172a';
        return (idx % 4 === 2) ? '#ffffff' : '#0f172a';
      }
      if (/^(brass_inlay|walnut)/.test(pid)) return '#ffffff';
      const surf = (effStyle === 'keycap' && Number(bgImg.padAlpha ?? 72) >= 65)
        ? (cfg.fill || col.padFill || facia.bgColor || col.glass || col.bg || '#111827')
        : (facia.bgColor || col.glass || col.bg || '#111827');
      return mlrsCatalogAutoContrastInk(surf, '#0f172a', '#ffffff');
    }
    const surf = (effStyle === 'outline' || effStyle === 'minimal')
      ? (facia.bgColor || col.glass || col.bg || '#ffffff')
      : (cfg.fill || (facia.bgColor ? facia.bgColor : (col.padFill || col.glass || col.bg || '#ffffff')));
    return mlrsCatalogAutoContrastInk(surf, '#0f172a', '#ffffff');
  }
  // [/PATCH_STUDIO_5_FIXES_V2_CATALOG]
  // === WAVE49A_3TIER_STENCIL_TAXONOMY_START ===
  const MODEL_ID_ALIASES = {
    'S1W': 'S1-W',
    'S1-W+': 'S1W+',
    'S2W': 'S2-W',
    'S2-W+': 'S2W+',
    'VR6': 'K6'
  };

  const STENCIL_TIER_FULL_PANEL = new Set([
    'U1', 'U2', 'U3',
    'B0', 'B0-B', 'B1', 'B1-B', 'B2', 'B2-B', 'B3', 'B3-B', 'B4', 'B4-B', 'B5', 'B5-B', 'B8', 'B8-B',
    'T1', 'T1-B', 'T2', 'T2-B', 'T3', 'T3-B', 'T4', 'T4-B',
    'Y1', 'Y2', 'Y3', 'PUSH3', 'M4'
  ]);

  const STENCIL_TIER_CUT_LABEL_V1_ENABLED = new Set([
    'K0', 'K0S', 'K0-B', 'K0S-B', 'K0-W', 'K0S-W'
  ]);

  const STENCIL_TIER_CUT_LABEL_V1_HELD = new Set([
    'K1', 'K2', 'K2-B', 'K2S', 'K2S-B', 'K3', 'K3S', 'K3P', 'K4', 'K5', 'K6', 'K6-B',
    'FUT087', 'FUT087-B',
    'S1-W', 'S1-B', 'S1W+', 'S2-W', 'S2-B', 'S2W+',
    'PUSH3-2'
  ]);

  const CUT_LABEL_ZONES_BY_ID = {
    'K0':      [{ id: 'outer_skirt', zones: ['scene_1', 'scene_2', 'scene_3', 'scene_4'], cutoutHoleMm: 42 }, { id: 'center_cap', shape: 'circle', diameterMm: 34 }],
    'K0-B':    [{ id: 'outer_skirt', zones: ['scene_1', 'scene_2', 'scene_3', 'scene_4'], cutoutHoleMm: 42 }, { id: 'center_cap', shape: 'circle', diameterMm: 34 }],
    'K0-W':    [{ id: 'outer_skirt', zones: ['scene_1', 'scene_2', 'scene_3', 'scene_4'], cutoutHoleMm: 42 }, { id: 'center_cap', shape: 'circle', diameterMm: 34 }],
    'K0S':     [{ id: 'outer_skirt', zones: ['zone_1', 'zone_2', 'zone_3', 'zone_4'], cutoutHoleMm: 42 }, { id: 'center_cap', shape: 'circle', diameterMm: 34 }],
    'K0S-B':   [{ id: 'outer_skirt', zones: ['zone_1', 'zone_2', 'zone_3', 'zone_4'], cutoutHoleMm: 42 }, { id: 'center_cap', shape: 'circle', diameterMm: 34 }],
    'K0S-W':   [{ id: 'outer_skirt', zones: ['zone_1', 'zone_2', 'zone_3', 'zone_4'], cutoutHoleMm: 42 }, { id: 'center_cap', shape: 'circle', diameterMm: 34 }],
    'K1':      [{ id: 'bezel_collar', cutoutHoleMm: 46 }],
    'K2':      [{ id: 'outer_skirt', cutoutHoleMm: 26 }],
    'K2-B':    [{ id: 'outer_skirt', cutoutHoleMm: 26 }],
    'K2S':     [{ id: 'bezel_collar', cutoutHoleMm: 60 }],
    'K2S-B':   [{ id: 'bezel_collar', cutoutHoleMm: 60 }],
    'K3':      [{ id: 'outer_skirt', cutoutHoleMm: 44 }],
    'K3S':     [{ id: 'outer_skirt', cutoutHoleMm: 44 }],
    'K3P':     [{ id: 'bezel_collar', cutoutHoleMm: 44 }],
    'K4':      [{ id: 'paddle_labels', zones: ['zone_1', 'zone_2', 'zone_3', 'zone_4'] }],
    'K5':      [{ id: 'outer_skirt', cutoutHoleMm: 38 }],
    'K6':      [{ id: 'outer_skirt', cutoutHoleMm: 38 }],
    'FUT087':  [{ id: 'bezel_collar', cutoutHoleMm: 52 }],
    'FUT087-B':[{ id: 'bezel_collar', cutoutHoleMm: 52 }],
    'S1-W':    [{ id: 'bezel_collar', cutoutHoleMm: 50 }],
    'S1-B':    [{ id: 'bezel_collar', cutoutHoleMm: 50 }],
    'S1W+':    [{ id: 'bezel_collar', cutoutHoleMm: 50 }],
    'S2-W':    [{ id: 'bezel_collar', cutoutHoleMm: 50 }],
    'S2-B':    [{ id: 'bezel_collar', cutoutHoleMm: 50 }],
    'S2W+':    [{ id: 'bezel_collar', cutoutHoleMm: 50 }],
    'PUSH3-2': [{ id: 'paddle_labels', zones: ['zone_1', 'zone_2'] }]
  };

  function _normalizeModelKey(id) {
    const up = String(id || '').trim().toUpperCase();
    return MODEL_ID_ALIASES[up] || up;
  }

  function getModel(modelOrId) {
    if (!modelOrId) return null;
    if (typeof modelOrId === 'object') return modelOrId;
    const rawUp = String(modelOrId).trim().toUpperCase();
    const normUp = _normalizeModelKey(rawUp);
    const exact = MODELS.find(x => String(x.id).toUpperCase() === normUp)
      || MODELS.find(x => String(x.id).toUpperCase() === rawUp);
    if (exact) return exact;
    const varM = /^(.+)-([BW])$/.exec(rawUp);
    if (varM) {
      const baseKey = _normalizeModelKey(varM[1]);
      const isB = varM[2] === 'B';
      const bm = MODELS.find(x => String(x.id).toUpperCase() === baseKey)
        || MODELS.find(x => String(x.id).toUpperCase() === varM[1])
        || (typeof EXCLUDED_SPI_MODELS !== 'undefined' && EXCLUDED_SPI_MODELS[baseKey]);
      if (bm) {
        const clone = Object.assign({}, bm, {
          id: rawUp,
          finish: isB ? 'black' : 'white',
          name: /\((White|Black)\)/i.test(bm.name || '')
            ? String(bm.name).replace(/\((White|Black)\)/i, isB ? '(Black)' : '(White)')
            : `${bm.name || bm.id} (${isB ? 'Black' : 'White'})`
        });
        return stampStencilTaxonomy(clone);
      }
    }
    return null;
  }

  function stampStencilTaxonomy(m) {
    if (!m || typeof m !== 'object') return m;
    if (m.proto) {
      m.protocol = m.proto;
      m.compatibleProtocols = Array.from(new Set([m.proto].concat(Array.isArray(m.altProtos) ? m.altProtos : [])));
    }
    const up = _normalizeModelKey(m.id);
    let baseUp = _normalizeModelKey(m.baseModel || m.base_model || m.base || up.replace(/-[BW]$/i, ''));
    if (m.isCustom || up.startsWith('CUST_')) {
      let candBase = m.baseModel || m.base_model || m.base || '';
      if (!candBase && up.startsWith('CUST_')) {
        const cm = /^CUST_([A-Z0-9]+)_/i.exec(up);
        if (cm) candBase = cm[1];
      }
      if (!candBase && typeof resolveBaseHardwareId === 'function') {
        candBase = resolveBaseHardwareId(m);
      }
      baseUp = _normalizeModelKey(candBase);
    }
    const checkId = (STENCIL_TIER_FULL_PANEL.has(up) || STENCIL_TIER_CUT_LABEL_V1_ENABLED.has(up) || STENCIL_TIER_CUT_LABEL_V1_HELD.has(up))
      ? up : baseUp;
    if (STENCIL_TIER_FULL_PANEL.has(checkId)) {
      m.stencilTier = 'full_panel';
      m.stencilV1Enabled = true;
      m.stencilCutZones = null;
    } else if (STENCIL_TIER_CUT_LABEL_V1_ENABLED.has(checkId)) {
      m.stencilTier = 'cut_label';
      m.stencilV1Enabled = true;
      m.stencilCutZones = CUT_LABEL_ZONES_BY_ID[checkId] || [{ id: 'outer_skirt', cutoutHoleMm: 42 }, { id: 'center_cap', shape: 'circle', diameterMm: 34 }];
    } else if (STENCIL_TIER_CUT_LABEL_V1_HELD.has(checkId)) {
      m.stencilTier = 'cut_label';
      m.stencilV1Enabled = false;
      m.stencilCutZones = CUT_LABEL_ZONES_BY_ID[checkId] || [{ id: 'bezel_collar' }];
    } else {
      m.stencilTier = 'non_stencil';
      m.stencilV1Enabled = false;
      m.stencilCutZones = null;
    }
    return m;
  }

  function getStencilCapability(modelOrId) {
    const m = getModel(modelOrId);
    const id = m ? m.id : String(modelOrId || '');
    const probed = m ? stampStencilTaxonomy(Object.assign({}, m)) : stampStencilTaxonomy({ id: _normalizeModelKey(id) });
    const tier = probed.stencilTier || 'non_stencil';
    const v1Enabled = Boolean(probed.stencilV1Enabled);
    const workflowPath = tier === 'full_panel'
      ? 'full_stencil'
      : (tier === 'cut_label' && v1Enabled ? 'cut_label_stencil' : 'ootb_locked');
    return {
      modelId: id,
      tier,
      v1Enabled,
      workflowPath,
      cutZones: probed.stencilCutZones ? JSON.parse(JSON.stringify(probed.stencilCutZones)) : null
    };
  }

  function isStencilEditable(modelOrId) {
    const cap = getStencilCapability(modelOrId);
    return (cap.tier === 'full_panel' || cap.tier === 'cut_label') && cap.v1Enabled === true;
  }
  // === WAVE49A_3TIER_STENCIL_TAXONOMY_END ===

  const CAPACITIVE_LAYOUTS = new Set([
    'b8', 'b_strip', 'b0', 'b5', 'u_panel', 'm4', 'k4', 'y_desk', 'push3'
  ]);

  const SINGLE_STICK_ON_LAYOUTS = new Set([
    'b8', 'b_strip', 'b0', 'b5', 'u_panel', 'm4', 'y_desk', 'push3'
  ]);

  function getStencilFitMode(modelOrId) {
    const m = getModel(modelOrId) || {};
    if (!isStencilCapable(m)) return 'none';
    if (m.isCustom) return 'single_sheet';
    return SINGLE_STICK_ON_LAYOUTS.has(m.layout) ? 'single_sheet' : 'cut_stickers';
  }

  function isSingleStickOnStencilReady(modelOrId) {
    return getStencilFitMode(modelOrId) === 'single_sheet';
  }

  function getStencilSupportTier(modelOrId) {
    if (!modelOrId) return 'none';
    const raw = getModel(modelOrId) || (typeof modelOrId === 'string'
      ? (MODELS.find(x => String(x.base || '').toUpperCase() === _normalizeModelKey(modelOrId).replace(/-B$/, '')) || { id: modelOrId })
      : modelOrId);
    const faciaTier = raw && raw.facia && raw.facia.stencilSupport;
    if (faciaTier === 'full' || faciaTier === 'partial' || faciaTier === 'none') return faciaTier;
    if (raw.stencilSupport === 'full' || raw.stencilSupport === 'partial' || raw.stencilSupport === 'none') return raw.stencilSupport;
    if (raw.stencilCapable === false) return 'none';
    const base = (raw.isCustom || String(raw.id || '').toUpperCase().startsWith('CUST_'))
      ? (typeof resolveBaseModel === 'function' ? (resolveBaseModel(raw) || raw) : raw)
      : raw;
    if (base && (base.stencilSupport === 'full' || base.stencilSupport === 'partial' || base.stencilSupport === 'none')) return base.stencilSupport;
    if (base && base.stencilCapable === false) return 'none';
    return CAPACITIVE_LAYOUTS.has(String((base && base.layout) || raw.layout || '').toLowerCase()) ? 'full' : 'none';
  }

  function getPartialStencilZones(modelOrId) {
    if (!modelOrId) return { cutouts: [], printable: [], regions: [], physicalNote: '' };
    const raw = getModel(modelOrId) || { id: modelOrId };
    const base = (raw.isCustom || String(raw.id || '').toUpperCase().startsWith('CUST_'))
      ? (typeof resolveBaseModel === 'function' ? (resolveBaseModel(raw) || raw) : raw)
      : raw;
    const bZones = (base && base.partialStencilZones) || {};
    const rZones = (raw && raw.partialStencilZones) || {};
    const fZones = (raw && raw.facia && raw.facia.partialStencilZones) || {};
    const cutouts = Array.from(new Set([...(bZones.cutouts || []), ...(rZones.cutouts || []), ...(fZones.cutouts || [])]));
    const printable = Array.from(new Set([...(bZones.printable || []), ...(rZones.printable || []), ...(fZones.printable || [])]));
    const regions = Array.from(new Set([...(bZones.regions || []), ...(rZones.regions || []), ...(fZones.regions || [])]));
    const slotMasks = Object.assign({}, bZones.slotMasks || {}, rZones.slotMasks || {}, fZones.slotMasks || {});
    Object.keys(slotMasks).forEach((k) => {
      if (slotMasks[k] === 'cutout' && !cutouts.includes(k)) cutouts.push(k);
      if (slotMasks[k] === 'printable' && !printable.includes(k)) printable.push(k);
    });
    return { cutouts, printable, regions, slotMasks, physicalNote: fZones.physicalNote || rZones.physicalNote || bZones.physicalNote || '' };
  }

  function isStencilCapable(modelOrId) {
    return isStencilEditable(modelOrId);
  }

  function isCapacitiveFlatPanel(modelOrId) {
    return isStencilEditable(modelOrId);
  }


  function resolveBaseHardwareId(modelOrId) {
    if (!modelOrId) return '';
    const m = typeof modelOrId === 'string'
      ? (MODELS.find(x => x.id === modelOrId) || { id: modelOrId })
      : modelOrId;
    const bId = m.baseModel || m.base_model || m.base || m.id || '';
    const baseObj = MODELS.find(x => x.id === bId && !x.isCustom) || MODELS.find(x => x.id === String(bId).replace(/-B$/, '') && !x.isCustom);
    return baseObj ? (baseObj.base || baseObj.id) : String(bId).replace(/-B$/, '');
  }

  function areModelsPhysicallyCompatible(customModelOrRem, physModelOrRem) {
    if (!customModelOrRem || !physModelOrRem) return false;
    const getMod = (item) => {
      if (typeof item === 'string') return MODELS.find(x => x.id === item) || { id: item };
      const vm = item.visual_model || item.model || item.id || '';
      const found = MODELS.find(x => x.id === vm);
      if (found) return found;
      if (item.base_model || item.baseModel) {
        const bm = MODELS.find(x => x.id === (item.base_model || item.baseModel));
        if (bm) return Object.assign({}, bm, { id: vm, baseModel: bm.id, isCustom: true });
      }
      return item;
    };
    const cm = getMod(customModelOrRem);
    const pm = getMod(physModelOrRem);
    if (pm.isCustom || String(pm.id || '').startsWith('CUST_')) return false;
    const cBase = resolveBaseHardwareId(cm);
    const pBase = resolveBaseHardwareId(pm);
    if (!cBase || !pBase) return false;
    return cBase.toUpperCase() === pBase.toUpperCase();
  }

  function getPhysicalDims(modelOrId) {
    const m = getModel(modelOrId) || (typeof modelOrId === 'string' ? { id: modelOrId } : (modelOrId || {}));
    const layout = m.layout || '';
    if (layout === 'b8') return { width_mm: 106, height_mm: 146, glass_w_mm: 100, glass_h_mm: 140, corner_mm: 4.5, led_x_pct: 50, led_y_pct: 7.5, mount: 'EU/AU Portrait Glass Wall Panel', form_factor: 'EU/AU Portrait Glass Wall Panel' };
    if (layout === 'u_panel') return { width_mm: 70, height_mm: 114, glass_w_mm: 65, glass_h_mm: 109, corner_mm: 4.0, led_x_pct: 50, led_y_pct: 8.5, mount: 'US Single-Gang Glass Wall Panel', form_factor: 'US Single-Gang Glass Wall Panel' };
    if (layout === 'm4') return { width_mm: 142, height_mm: 86, glass_w_mm: 136, glass_h_mm: 80, corner_mm: 4.0, led_x_pct: 8.5, led_y_pct: 11, mount: 'Italian 503/504 Landscape Glass Panel', form_factor: 'Italian 503/504 Landscape Glass Panel' };
    if (layout === 'b_strip' || layout === 'b0' || layout === 'b5') return { width_mm: 86, height_mm: 86, glass_w_mm: 81, glass_h_mm: 81, corner_mm: 4.0, led_x_pct: 50, led_y_pct: 8.0, mount: '86x86mm Square Glass Wall Panel', form_factor: '86x86mm Square Glass Wall Panel' };
    if (layout === 'k0') return m.zonesMode
      ? { width_mm: 86, height_mm: 86, glass_w_mm: 82, glass_h_mm: 82, corner_mm: 4.0, led_x_pct: 50, led_y_pct: 10.0, mount: '86x86mm Square Magnetic 4-Zone Rotary Panel', form_factor: '86x86mm Square Magnetic 4-Zone Rotary Panel' }
      : { width_mm: 86, height_mm: 86, glass_w_mm: 82, glass_h_mm: 82, corner_mm: 7.5, led_x_pct: 50, led_y_pct: 13.5, mount: '86x86mm Square Magnetic Rotary Push-Dimmer', form_factor: '86x86mm Square Magnetic Rotary Push-Dimmer' };
    if (layout === 'y_desk') return { width_mm: 86, height_mm: 86, glass_w_mm: 80, glass_h_mm: 80, corner_mm: 4.0, led_x_pct: 50, led_y_pct: 8.5, mount: '86x86mm Square Magnetic Glass Wall Panel', form_factor: '86x86mm Square Glass Wall Panel' };
    if (layout === 'push3') return { width_mm: 86, height_mm: 86, glass_w_mm: 80, glass_h_mm: 80, corner_mm: 4.0, led_x_pct: 50, led_y_pct: 8.5, mount: '86x86mm Square 3-Gang Glass Wall Switch', form_factor: '86x86mm Square 3-Gang Wall Panel' };
    if (layout === 'k2') return m.plate
      ? { width_mm: 86, height_mm: 86, glass_w_mm: 80, glass_h_mm: 80, corner_mm: 4.0, led_x_pct: 50, led_y_pct: 10.0, mount: '86x86mm Square Magnetic Wall Cradle', form_factor: '86x86x19.5mm Square Cradle 5-Button CCT' }
      : { width_mm: 60, height_mm: 60, glass_w_mm: 56, glass_h_mm: 56, corner_mm: 30.0, shape: 'round', led_x_pct: 50, led_y_pct: 14.0, mount: 'Ø60mm Round Magnetic 5-Button Puck', form_factor: 'Ø60x15mm Round Magnetic Puck' };
    if (layout === 'k3') return m.square
      ? { width_mm: 86, height_mm: 86, glass_w_mm: 80, glass_h_mm: 80, corner_mm: 4.0, led_x_pct: 50, led_y_pct: 10.0, mount: '86x86mm Square Wheel Wall Panel', form_factor: '86x86x23mm Square Wheel Panel' }
      : { width_mm: 64, height_mm: 64, glass_w_mm: 60, glass_h_mm: 60, corner_mm: 32.0, shape: 'round', led_x_pct: 50, led_y_pct: 14.0, mount: 'Ø64mm Round Rotating Wheel Puck', form_factor: 'Ø64x20mm Round Wheel Puck' };
    if (layout === 'k6' || layout === 'k5' || layout === 'k_display') return { width_mm: 69, height_mm: 69, glass_w_mm: 62, glass_h_mm: 62, corner_mm: 34.5, shape: 'round', led_x_pct: 50, led_y_pct: 35, mount: 'Ø69mm Round Free-Standing LED-Display Knob', form_factor: 'Ø69×23mm Round Rotary Knob Remote' };
    if (layout === 's_puck') return { width_mm: 70, height_mm: 70, glass_w_mm: 64, glass_h_mm: 64, corner_mm: 35.0, shape: 'round', led_x_pct: 50, led_y_pct: 16, mount: '70mm Round Magnetic Touch Puck', form_factor: '70mm Round Capacitive Puck' };
    if (layout === 'fut087') return { width_mm: 80, height_mm: 80, glass_w_mm: 62, glass_h_mm: 62, corner_mm: 40.0, shape: 'round', led_x_pct: 50, led_y_pct: 18, mount: '80mm Round Dimmer Puck', form_factor: '80mm Round Touch Dimmer' };
    if (layout === 'fut089' || layout === 'fut089s') return { width_mm: 47, height_mm: 153, glass_w_mm: 43, glass_h_mm: 148, corner_mm: 10.0, led_x_pct: 50, led_y_pct: 5.5, mount: layout === 'fut089s' ? 'Handheld 6-Zone + 4 Scenes Remote' : 'Handheld 8-Zone Remote Overlay', form_factor: layout === 'fut089s' ? '47×153×19mm Handheld 6-Zone + 4 Scenes' : '47x153mm Handheld 8-Zone Remote' };
    if (layout === 'fut092' || layout === 'c_wheel' || layout === 'c_slot') return { width_mm: 47, height_mm: 138, glass_w_mm: 43, glass_h_mm: 133, corner_mm: 10.0, led_x_pct: 50, led_y_pct: 6.0, mount: 'Handheld 4-Zone Remote Overlay', form_factor: '47x138mm Handheld Capacitive Remote' };
    return { width_mm: 86, height_mm: 86, glass_w_mm: 80, glass_h_mm: 80, corner_mm: 4.0, mount: 'Standard Panel', form_factor: 'Standard Remote / Wall Panel' };
  }

  // Standardised 24x24 Architectural Vector Icons: Rooms (Group A) + Devices & Controls (Group B)
  const FACIA_ICONS = {
    none:       { group: 'basic',  name: 'No Icon (Text Only)', svg: '' },
    // --- Standardised Room Icons (for Multi-Zone Remotes) ---
    home_all:   { group: 'room',   name: 'Whole Home / All', svg: '<path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6h-5v6H4a1 1 0 0 1-1-1v-9.5z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/>' },
    sofa:       { group: 'room',   name: 'Living / Lounge', svg: '<path d="M5 11V8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3m-16 0h18v5H3v-5zm2 5v2.5m14-2.5v2.5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>' },
    kitchen:    { group: 'room',   name: 'Kitchen', svg: '<rect x="4" y="4" width="16" height="16" rx="2" fill="none" stroke="currentColor" stroke-width="1.9"/><line x1="4" y1="10" x2="20" y2="10" stroke="currentColor" stroke-width="1.8"/><circle cx="8" cy="7" r="1" fill="currentColor"/><circle cx="12" cy="7" r="1" fill="currentColor"/><line x1="9" y1="13" x2="15" y2="13" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>' },
    dining:     { group: 'room',   name: 'Dining Room', svg: '<path d="M7 3v7a2 2 0 0 0 4 0V3M9 3v18m8-18c-2.2 2-2.2 6 0 8v10" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>' },
    bed:        { group: 'room',   name: 'Master Bedroom', svg: '<path d="M3 7v11m0-4h18m0 4v-7a2 2 0 0 0-2-2h-8v5M7 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>' },
    bed_single: { group: 'room',   name: 'Bedroom 2 / Guest', svg: '<path d="M4 9v9m16-7v7M4 14h16M6 14v-3a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v3" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>' },
    bath:       { group: 'room',   name: 'Bathroom / Ensuite', svg: '<path d="M4 12h16v3a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4v-3zm2-6a2 2 0 0 1 4 0v1M6 12V6m2 13v2m8-2v2" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>' },
    desk:       { group: 'room',   name: 'Study / Office', svg: '<rect x="4" y="4" width="16" height="10" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M12 14v4m-4 0h8M3 20h18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>' },
    stairs:     { group: 'room',   name: 'Hallway / Stairs', svg: '<path d="M4 19h4v-4h4v-4h4V7h4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' },
    garden:     { group: 'room',   name: 'Patio / Outdoor', svg: '<path d="M12 21v-8m0 0C8 13 6 9.5 6 6c3.5 0 6 2 6 7zm0 0c4 0 6-3.5 6-7-3.5 0-6 2-6 7z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>' },
    tv:         { group: 'room',   name: 'Cinema / Media', svg: '<rect x="3" y="5" width="18" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M8 21h8m-4-4v4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>' },
    garage:     { group: 'room',   name: 'Garage / Entry', svg: '<path d="M3 10L12 4l9 6v10H3V10zm3 3h12m-12 3.5h12" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>' },

    // --- Multi-Function Room Devices (Tap = +1 Step Cycle, Hold = ON/OFF Toggle) ---
    fan:        { group: 'device', name: 'Ceiling Fan (1-6 / Hold)', svg: '<circle cx="12" cy="12" r="2" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M12 10c-2-3.5 1-6.5 3.5-5 1.8 1 .8 4-1.5 5m2 2c3.5-2 6.5 1 5 3.5-1 1.8-4 .8-5-1.5m-2 2c2 3.5-1 6.5-3.5 5-1.8-1-.8-4 1.5-5m-2-2c-3.5 2-6.5-1-5-3.5 1-1.8 4-.8 5 1.5" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/>' },
    blinds:     { group: 'device', name: 'Roller Blinds (Step / Hold)', svg: '<path d="M4 4h16M5 8h14M5 12h14M5 16h14M12 16v4m-2 0h4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>' },
    curtains:   { group: 'device', name: 'Motor Curtains', svg: '<path d="M3 4h18M5 4c0 6 3 9 3 16M19 4c0 6-3 9-3 16M5 13h3m8 0h3" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>' },
    ac:         { group: 'device', name: 'AC / Climate', svg: '<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.5 5L12 7.5 14.5 5M9.5 19L12 16.5 14.5 19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>' },
    heater:     { group: 'device', name: 'Heater / Towel Rail', svg: '<path d="M7 20V6a2 2 0 0 1 4 0v14a2 2 0 0 0 4 0V6a2 2 0 0 1 4 0v14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>' },
    speaker:    { group: 'device', name: 'Sonos / Audio', svg: '<rect x="6" y="3" width="12" height="18" rx="2" fill="none" stroke="currentColor" stroke-width="1.9"/><circle cx="12" cy="14.5" r="3" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="7.5" r="1" fill="currentColor"/>' },
    music:      { group: 'device', name: 'Music / Playlist', svg: '<path d="M9 18V6l11-2v12" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/><circle cx="6.5" cy="18" r="2.4" fill="none" stroke="currentColor" stroke-width="1.9"/><circle cx="17.5" cy="16" r="2.4" fill="none" stroke="currentColor" stroke-width="1.9"/>' },
    pendant:    { group: 'device', name: 'Pendant / Chandelier', svg: '<path d="M12 3v5m-6 6a6 6 0 0 1 12 0H6zm4 0a2 2 0 0 0 4 0" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>' },
    downlight:  { group: 'device', name: 'Recessed Downlights', svg: '<ellipse cx="12" cy="8" rx="7" ry="3" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M8 13l-2 5m6-4v5m4-6l2 5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>' },
    strip:      { group: 'device', name: 'LED Cove / Strip', svg: '<rect x="3" y="9" width="18" height="6" rx="2" fill="none" stroke="currentColor" stroke-width="1.9"/><circle cx="7.5" cy="12" r="1" fill="currentColor"/><circle cx="12" cy="12" r="1" fill="currentColor"/><circle cx="16.5" cy="12" r="1" fill="currentColor"/>' },
    lamp:       { group: 'device', name: 'Floor / Reading Lamp', svg: '<path d="M7 4h10l2.5 7h-15L7 4zm5 7v9m-4 0h8" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>' },
    bulb:       { group: 'device', name: 'Smart Bulb', svg: '<path d="M9 18h6m-5 3h4M12 3a6 6 0 0 0-3.8 10.6c.7.6 1.3 1.5 1.5 2.4h4.6c.2-.9.8-1.8 1.5-2.4A6 6 0 0 0 12 3z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>' },
    extractor:  { group: 'device', name: 'Exhaust / Ventilation', svg: '<rect x="4" y="4" width="16" height="16" rx="3" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="4.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 7.5v9M7.5 12h9" stroke="currentColor" stroke-width="1.6"/>' },
    power:      { group: 'device', name: 'Master Power', svg: '<path d="M12 3v9m6.36-5.36a9 9 0 1 1-12.73 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' },
    sun:        { group: 'device', name: 'Bright / Daylight', svg: '<circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 2v2.5M12 19.5V22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M2 12h2.5M19.5 12H22M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>' },
    moon:       { group: 'device', name: 'Night / Sleep', svg: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/>' },
    sparkles:   { group: 'device', name: 'Scene / Mood', svg: '<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8L12 3zm6 12l.9 2.1L21 18l-2.1.9L18 21l-.9-2.1L15 18l2.1-.9L18 15z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>' },
    coffee:     { group: 'device', name: 'Morning Scene', svg: '<path d="M17 8h1a3 3 0 0 1 0 6h-1M5 8h12v6a5 5 0 0 1-5 5H10a5 5 0 0 1-5-5V8zm-1 13h14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>' },
    timer:      { group: 'device', name: 'Delay Off / Timer', svg: '<circle cx="12" cy="13" r="8" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M12 9v4l2.5 2M9.5 2h5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>' },
    lock:       { group: 'device', name: 'Away / Lock', svg: '<rect x="5" y="11" width="14" height="9" rx="2" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M8 11V7a4 4 0 0 1 8 0v4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>' },
    warm_cool:  { group: 'device', name: 'Warm / Cool CCT', svg: '<path d="M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zm0 0v16" fill="none" stroke="currentColor" stroke-width="1.9"/>' },
    garage_door:{ group: 'device', name: 'Garage Roller Door', svg: '<path d="M3 9.5L12 4l9 5.5V20h-2v-8H5v8H3V9.5zm4 2.5h10m-10 3h10m-10 3h10" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"/>' },
    gate:       { group: 'device', name: 'Driveway Gate', svg: '<path d="M3 7v12M21 7v12M3 10h18M3 16h18M7 7v12M12 5v14M17 7v12" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/>' },
    robot_vac:  { group: 'device', name: 'Robot Vacuum', svg: '<circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.9"/><circle cx="12" cy="9" r="1.6" fill="currentColor"/><path d="M7.5 15.5h9" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>' },
    cctv:       { group: 'device', name: 'Cameras / Intercom', svg: '<path d="M3 9l11-4 5 4-9 4-7-4zm9 4v4h6M18 9l3 2.5-2 2.5" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"/>' },
    kettle:     { group: 'device', name: 'Morning Kettle / Coffee', svg: '<path d="M6 19h10l-1-10H7L6 19zm10-8h2.5a2 2 0 0 1 0 4H15.5M5 9l-2-2m6-3v2m4-2v2" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"/>' },
    sprinkler:  { group: 'device', name: 'Garden Irrigation', svg: '<path d="M9 20h6m-3-4v4m-5-7c1.5-2 3-3 5-3s3.5 1 5 3M6 8c1-1.5 2-2 3-2m9 2c-1-1.5-2-2-3-2M12 4v3" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/>' },
    ev_car:     { group: 'device', name: 'EV Charger', svg: '<path d="M5 16l1.5-5h9L17 16M4 16h14v3H4v-3zm2.5 3v1.5m9-1.5v1.5M19 7l-2 3h3l-2 3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>' },
    fireplace:  { group: 'device', name: 'Fireplace', svg: '<path d="M4 5h16v15H4V5zm8 15c-2.5 0-4-1.8-4-4 0-2.5 2.5-4.2 4-6.5 1.5 2.3 4 4 4 6.5 0 2.2-1.5 4-4 4z" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round"/>' },
    awning:     { group: 'device', name: 'Patio Awning / Pergola', svg: '<path d="M4 5v15M4 6h16l-2 5H4M8 11v3m5-3v3m5-3v3" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"/>' },
    shield_home:{ group: 'device', name: 'Home Alarm / Security', svg: '<path d="M12 3l7 3v5.5c0 4.5-3 7.8-7 9.5-4-1.7-7-5-7-9.5V6l7-3zm-2.5 9l2 2 3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"/>' },
    sos_help:   { group: 'device', name: 'Care Alert / Call Help', svg: '<path d="M12 21s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.6-7 10-7 10zm0-10v4m-2-2h4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>' },
    bell:       { group: 'device', name: 'Chime / Doorbell', svg: '<path d="M18 15V10a6 6 0 1 0-12 0v5l-2 2h16l-2-2zm-7.5 4a2 2 0 0 0 3 0" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"/>' }
  };

  const FACIA_FONTS = {
    sans:      { name: 'Clean Sans (Inter)',        stack: 'Inter,system-ui,-apple-system,sans-serif', charFactor: 0.55 },
    geometric: { name: 'Geometric (Century/Futura)', stack: '"Century Gothic",Futura,"Trebuchet MS",sans-serif', charFactor: 0.58 },
    condensed: { name: 'Condensed (Space-Saving)',  stack: '"Arial Narrow","Roboto Condensed",Impact,sans-serif', charFactor: 0.44 },
    rounded:   { name: 'Soft Rounded',              stack: '"SF Pro Rounded","Nunito","Segoe UI",sans-serif', charFactor: 0.56 },
    mono:      { name: 'Technical Mono',            stack: 'ui-monospace,SFMono-Regular,Consolas,monospace', charFactor: 0.60 },
    serif:     { name: 'Architectural Serif',       stack: 'Georgia,"Times New Roman",serif', charFactor: 0.54 }
  };

  function svgToDataUri(svgStr) {
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(svgStr.trim().replace(/\s+/g, ' '));
  }

  // Generate a single botanical petal from hub (hx, hy) at rStart out to tip at (tx, ty)
  function radialPetalPath(hx, hy, rStart, angleDeg, rTip, halfWidthDeg, bellyFrac) {
    const pL = polarPt(hx, hy, rStart, angleDeg - halfWidthDeg * 0.85);
    const pR = polarPt(hx, hy, rStart, angleDeg + halfWidthDeg * 0.85);
    const r1 = rStart + (rTip - rStart) * 0.42;
    const r2 = rStart + (rTip - rStart) * (bellyFrac || 0.86);
    const c1L = polarPt(hx, hy, r1, angleDeg - halfWidthDeg * 1.04);
    const c2L = polarPt(hx, hy, r2, angleDeg - halfWidthDeg * 0.92);
    const tip = polarPt(hx, hy, rTip, angleDeg);
    const c2R = polarPt(hx, hy, r2, angleDeg + halfWidthDeg * 0.92);
    const c1R = polarPt(hx, hy, r1, angleDeg + halfWidthDeg * 1.04);
    return `M ${pL.x.toFixed(2)} ${pL.y.toFixed(2)} C ${c1L.x.toFixed(2)} ${c1L.y.toFixed(2)} ${c2L.x.toFixed(2)} ${c2L.y.toFixed(2)} ${tip.x.toFixed(2)} ${tip.y.toFixed(2)} C ${c2R.x.toFixed(2)} ${c2R.y.toFixed(2)} ${c1R.x.toFixed(2)} ${c1R.y.toFixed(2)} ${pR.x.toFixed(2)} ${pR.y.toFixed(2)} Z`;
  }

  // Build exact 1:1 hardware-aligned SVG background artwork for ANY MiBoxer model & segment count!
  const STENCIL_DYNAMIC_THEMES = [
    { id: 'sunflower_garden', category: 'signature', emoji: '🌻', name: 'Golden Sunflower & Vine', nameZh: '向日葵与藤蔓', prefTheme: 'matte_black', prefPadStyle: 'dark_pill', bg: '#071c15', accent: '#facc15', accent2: '#10b981', ink: '#fef08a', contour: '#4ade80' },
    { id: 'industrial_cogs', category: 'signature', emoji: '⚙️', name: 'Clockwork Cogs & Gear Racks', nameZh: '工业齿轮与齿轨', prefTheme: 'matte_black', prefPadStyle: 'dark_pill', bg: '#101620', accent: '#f59e0b', accent2: '#94a3b8', ink: '#e2e8f0', contour: '#38bdf8' },
    { id: 'art_deco_filigree', category: 'signature', emoji: '✨', name: 'Art Deco Gold Filigree', nameZh: '装饰艺术鎏金纹', prefTheme: 'matte_black', prefPadStyle: 'dark_pill', bg: '#0f131c', accent: '#d4af37', accent2: '#fef08a', ink: '#fef9c3', contour: '#fbbf24' },
    { id: 'kintsugi_waves', category: 'signature', emoji: '💎', name: 'Kintsugi Marble & Silk Waves', nameZh: '金缮大理石波纹', prefTheme: 'matte_black', prefPadStyle: 'dark_pill', bg: '#141a24', accent: '#eab308', accent2: '#cbd5e1', ink: '#f8fafc', contour: '#fde047' },
    { id: 'monstera_atrium', category: 'signature', emoji: '🌿', name: 'Botanical Sunroom & Fern', nameZh: '龟背竹温室蕨叶', prefTheme: 'matte_black', prefPadStyle: 'dark_pill', bg: '#061a14', accent: '#34d399', accent2: '#059669', ink: '#d1fae5', contour: '#4ade80' },
    { id: 'titanium_precision', category: 'signature', emoji: '📐', name: 'Brushed Titanium & Vernier', nameZh: '拉丝钛金精密刻度', prefTheme: 'charcoal_brass', prefPadStyle: 'dark_pill', bg: '#1e2530', accent: '#38bdf8', accent2: '#94a3b8', ink: '#f1f5f9', contour: '#7dd3fc' },
    { id: 'season_spring', category: 'seasons', emoji: '🌸', name: 'Spring Cherry Blossom', nameZh: '春日樱花', prefTheme: 'pure_white', prefPadStyle: 'light_pill', bg: '#fff1f2', accent: '#f472b6', accent2: '#86efac', ink: '#4c0519', contour: '#f9a8d4' },
    { id: 'season_summer', category: 'seasons', emoji: '☀️', name: 'Coastal Summer Sunburst', nameZh: '海岸夏日阳光', prefTheme: 'pure_white', prefPadStyle: 'dark_pill', bg: '#072a40', accent: '#38bdf8', accent2: '#fbbf24', ink: '#e0f2fe', contour: '#38bdf8' },
    { id: 'season_autumn', category: 'seasons', emoji: '🍂', name: 'Autumn Maple Harvest', nameZh: '金秋红枫', prefTheme: 'matte_black', prefPadStyle: 'dark_pill', bg: '#1f1008', accent: '#f97316', accent2: '#eab308', ink: '#ffedd5', contour: '#fbbf24' },
    { id: 'season_winter', category: 'seasons', emoji: '❄️', name: 'Alpine Winter Frost', nameZh: '阿尔卑斯霜雪', prefTheme: 'pure_white', prefPadStyle: 'dark_pill', bg: '#0c2238', accent: '#bae6fd', accent2: '#38bdf8', ink: '#f0f9ff', contour: '#7dd3fc' },
    { id: 'holiday_christmas', category: 'holidays', emoji: '🎄', name: 'Christmas Pine & Stars', nameZh: '圣诞松针星光', prefTheme: 'matte_black', prefPadStyle: 'dark_pill', bg: '#091f17', accent: '#fbbf24', accent2: '#22c55e', ink: '#fef3c7', contour: '#4ade80' },
    { id: 'holiday_easter', category: 'holidays', emoji: '🐣', name: 'Easter Meadow & Filigree', nameZh: '复活节春日草甸', prefTheme: 'pure_white', prefPadStyle: 'light_pill', bg: '#f0fdf4', accent: '#38bdf8', accent2: '#facc15', ink: '#0f172a', contour: '#4ade80' }
  ];

  function extractStencilLayoutMetrics(modelOrId, touchZones, facia) {
    const m = typeof modelOrId === 'string' ? (MODELS.find(x => x.id === modelOrId) || MODELS[0]) : (modelOrId || MODELS[0]);
    const bp = getPanelBlueprint(m);
    const dims = getPhysicalDims(m);
    const tz = touchZones || {};
    const f = facia || {};
    const gx = bp.glass.x, gy = bp.glass.y, gw = bp.glass.w, gh = bp.glass.h;
    const norm = (x, y, w, h) => ({
      x: Number((((x - gx) / gw) * 100).toFixed(1)),
      y: Number((((y - gy) / gh) * 100).toFixed(1)),
      w: Number(((w / gw) * 100).toFixed(1)),
      h: Number(((h / gh) * 100).toFixed(1))
    });
    const ringSlot = bp.slots.find(s => s.type === 'ring') || null;
    const wheelSplits = Number(f.wheelSplits || (tz.hue_ring && tz.hue_ring.enabled ? tz.hue_ring.segments : 0) || 0);
    const wheel = ringSlot ? {
      cx: ringSlot.cx, cy: ringSlot.cy, rIn: ringSlot.rIn, rOut: ringSlot.rOut,
      splits: wheelSplits,
      pct: {
        cx: Number((((ringSlot.cx - gx) / gw) * 100).toFixed(1)),
        cy: Number((((ringSlot.cy - gy) / gh) * 100).toFixed(1)),
        rOut: Number(((ringSlot.rOut / Math.min(gw, gh)) * 100).toFixed(1))
      }
    } : null;
    const bars = bp.slots.filter(s => s.type === 'vbar' || s.type === 'hbar').map((s) => {
      const sc = s.surf ? tz[s.surf] : null;
      let splits = (sc && sc.enabled && Number(sc.segments) >= 2) ? Number(sc.segments) : 1;
      if (s.surf === 'sat_bar' && Number(f.leftBarSplits) >= 1) splits = Number(f.leftBarSplits);
      if (s.surf === 'bri_bar' && Number(f.rightBarSplits) >= 1) splits = Number(f.rightBarSplits);
      if (s.surf === 'cct_bar' && Number(f.barSplits) >= 1) splits = Number(f.barSplits);
      return {
        key: s.key, surf: s.surf || s.key, type: s.type, x: s.x, y: s.y, w: s.w, h: s.h,
        splits: Math.max(1, Math.min(6, splits)),
        pct: norm(s.x, s.y, s.w, s.h)
      };
    });
    const pads = bp.slots.filter(s => s.type === 'circle' || s.type === 'rect' || s.type === 'rocker').map(s => {
      const box = s.type === 'circle'
        ? { x: s.cx - s.r, y: s.cy - s.r, w: s.r * 2, h: s.r * 2, cx: s.cx, cy: s.cy, r: s.r }
        : { x: s.x, y: s.y, w: s.w, h: s.h, cx: s.x + s.w / 2, cy: s.y + s.h / 2, rx: s.rx || 4 };
      return Object.assign({ key: s.key, type: s.type, pct: norm(box.x, box.y, box.w, box.h) }, box);
    });
    const safeZones = [];
    if (wheel) safeZones.push({ kind: 'wheel', label: wheelSplits >= 2 ? `Ring (${wheelSplits} petals)` : 'Color Ring', pct: norm(wheel.cx - wheel.rOut, wheel.cy - wheel.rOut, wheel.rOut * 2, wheel.rOut * 2) });
    bars.forEach(b => safeZones.push({ kind: 'slider', label: `${b.surf === 'sat_bar' ? 'Left Slider' : b.surf === 'bri_bar' ? 'Right Slider' : 'Bar'} (${b.splits === 1 ? 'smooth' : b.splits + ' zones'})`, pct: b.pct }));
    pads.forEach(p => safeZones.push({ kind: 'pad', label: p.key, pct: p.pct }));
    return {
      modelId: m.id,
      viewBox: `${gx} ${gy} ${gw} ${gh}`,
      gx, gy, gw, gh,
      width_mm: Number(dims.width_mm || 86),
      height_mm: Number(dims.height_mm || 86),
      wheel, bars, pads, safeZones,
      splitSegments: {
        wheelSplits,
        bars: bars.reduce((acc, b) => { acc[b.surf] = b.splits; return acc; }, {})
      }
    };
  }

  function renderDynamicStencilThemeSvg(themeId, layoutMetrics, opts) {
    const o = opts || {};
    const lm = layoutMetrics || extractStencilLayoutMetrics('B8', null, null);
    const th = STENCIL_DYNAMIC_THEMES.find(t => t.id === themeId) || STENCIL_DYNAMIC_THEMES[0];
    const gx = lm.gx, gy = lm.gy, gw = lm.gw, gh = lm.gh;
    const cx = lm.wheel ? lm.wheel.cx : (gx + gw / 2);
    const cy = lm.wheel ? lm.wheel.cy : (gy + gh * 0.42);
    const rOut = lm.wheel ? lm.wheel.rOut : Math.min(gw, gh) * 0.28;
    const rIn = lm.wheel ? lm.wheel.rIn : rOut * 0.56;
    const scale = Math.max(0.4, Math.min(2.4, Number(o.scale ?? 100) / 100));
    const panX = (Number(o.x ?? 0) / 100) * gw;
    const panY = (Number(o.y ?? 0) / 100) * gh;
    const bgCol = (o.bgColor && /^#[0-9a-fA-F]{6}$/.test(o.bgColor)) ? o.bgColor : th.bg;
    const contourOnly = Boolean(o.contourOnly);
    const strokeMain = contourOnly ? (o.contourColor || th.contour || '#4ade80') : th.accent;
    const strokeSec = contourOnly ? (o.contourColor || th.contour || '#4ade80') : th.accent2;
    const bgFill = contourOnly ? 'none' : bgCol;
    const opA = contourOnly ? 0.55 : 1;

    const uidT = `dt_${th.id.slice(0, 6)}_${Math.round(gw)}`;
    let out = contourOnly ? '' : `<rect x="${gx}" y="${gy}" width="${gw}" height="${gh}" fill="${bgFill}"/>`;
    if (!contourOnly) {
      out += `<defs><radialGradient id="${uidT}_rad" cx="50%" cy="42%" r="68%">
        <stop offset="0%" stop-color="${th.accent}" stop-opacity="0.22"/>
        <stop offset="62%" stop-color="${th.accent2}" stop-opacity="0.09"/>
        <stop offset="100%" stop-color="${bgCol}" stop-opacity="0"/>
      </radialGradient></defs><rect x="${gx}" y="${gy}" width="${gw}" height="${gh}" fill="url(#${uidT}_rad)"/>`;
    }

    let art = '';
    const barDividers = (col, sw) => {
      let s = '';
      (lm.bars || []).forEach(b => {
        if (b.type === 'vbar') {
          s += `<rect x="${(b.x - 1.4).toFixed(1)}" y="${(b.y - 1.4).toFixed(1)}" width="${(b.w + 2.8).toFixed(1)}" height="${(b.h + 2.8).toFixed(1)}" rx="5" fill="none" stroke="${col}" stroke-width="${sw}" opacity="0.62"/>`;
          if (b.splits >= 2) {
            for (let i = 1; i < b.splits; i++) {
              const yy = b.y + (b.h * i) / b.splits;
              s += `<line x1="${(b.x - 2.6).toFixed(1)}" y1="${yy.toFixed(1)}" x2="${(b.x + b.w + 2.6).toFixed(1)}" y2="${yy.toFixed(1)}" stroke="${col}" stroke-width="${(sw * 1.15).toFixed(2)}" opacity="0.82"/>`;
            }
          } else {
            for (let i = 0; i <= 10; i++) {
              const yy = b.y + (b.h * i) / 10;
              const tk = (i % 5 === 0) ? 3.2 : 1.7;
              s += `<line x1="${(b.x - tk - 0.6).toFixed(1)}" y1="${yy.toFixed(1)}" x2="${(b.x - 0.8).toFixed(1)}" y2="${yy.toFixed(1)}" stroke="${col}" stroke-width="0.65" opacity="0.58"/>`;
              s += `<line x1="${(b.x + b.w + 0.8).toFixed(1)}" y1="${yy.toFixed(1)}" x2="${(b.x + b.w + tk + 0.6).toFixed(1)}" y2="${yy.toFixed(1)}" stroke="${col}" stroke-width="0.65" opacity="0.58"/>`;
            }
          }
        } else {
          s += `<rect x="${(b.x - 1.4).toFixed(1)}" y="${(b.y - 1.4).toFixed(1)}" width="${(b.w + 2.8).toFixed(1)}" height="${(b.h + 2.8).toFixed(1)}" rx="5" fill="none" stroke="${col}" stroke-width="${sw}" opacity="0.62"/>`;
          if (b.splits >= 2) {
            for (let i = 1; i < b.splits; i++) {
              const xx = b.x + (b.w * i) / b.splits;
              s += `<line x1="${xx.toFixed(1)}" y1="${(b.y - 2.6).toFixed(1)}" x2="${xx.toFixed(1)}" y2="${(b.y + b.h + 2.6).toFixed(1)}" stroke="${col}" stroke-width="${(sw * 1.15).toFixed(2)}" opacity="0.82"/>`;
            }
          }
        }
      });
      return s;
    };

    if (th.id === 'sunflower_garden') {
      const petals = Math.max(12, (lm.wheel && lm.wheel.splits >= 4 ? lm.wheel.splits * 2 : 16));
      for (let i = 0; i < petals; i++) {
        const a = (i * 360) / petals;
        const p1 = polarPt(cx, cy, rIn * 0.85, a - 8);
        const tip = polarPt(cx, cy, rOut + 10 + (i % 2) * 3, a);
        const p2 = polarPt(cx, cy, rIn * 0.85, a + 8);
        art += `<path d="M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} Q ${tip.x.toFixed(1)} ${tip.y.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)} Z" fill="${contourOnly ? 'none' : (i % 2 ? '#eab308' : '#facc15')}" fill-opacity="${contourOnly ? 0 : 0.48}" stroke="${strokeMain}" stroke-width="0.9"/>`;
      }
      // Organic vine stalks flanking sliders and bottom
      art += `<path d="M ${cx.toFixed(1)} ${(gy + gh).toFixed(1)} C ${(cx - 10).toFixed(1)} ${(gy + gh * 0.78).toFixed(1)}, ${(cx + 10).toFixed(1)} ${(gy + gh * 0.65).toFixed(1)}, ${cx.toFixed(1)} ${(cy + rOut).toFixed(1)}" fill="none" stroke="${strokeSec}" stroke-width="2.2" stroke-linecap="round"/>`;
      (lm.bars || []).forEach((b, bi) => {
        const bx = bi === 0 ? (b.x - 3.5) : (b.x + b.w + 3.5);
        art += `<path d="M ${bx.toFixed(1)} ${(b.y + b.h + 10).toFixed(1)} C ${(bx + (bi ? 5 : -5)).toFixed(1)} ${(b.y + b.h * 0.65).toFixed(1)}, ${(bx + (bi ? -4 : 4)).toFixed(1)} ${(b.y + b.h * 0.3).toFixed(1)}, ${bx.toFixed(1)} ${(b.y - 6).toFixed(1)}" fill="none" stroke="${strokeSec}" stroke-width="1.35"/>`;
        const leafCount = Math.max(2, b.splits);
        for (let li = 0; li < leafCount; li++) {
          const ly = b.y + ((li + 0.5) * b.h) / leafCount;
          const dir = bi === 0 ? -1 : 1;
          art += `<path d="M ${bx.toFixed(1)} ${ly.toFixed(1)} Q ${(bx + dir * 7).toFixed(1)} ${(ly - 5).toFixed(1)} ${(bx + dir * 9).toFixed(1)} ${(ly - 1).toFixed(1)} Q ${(bx + dir * 6).toFixed(1)} ${(ly + 4).toFixed(1)} ${bx.toFixed(1)} ${ly.toFixed(1)}" fill="${contourOnly ? 'none' : '#10b981'}" fill-opacity="0.45" stroke="${strokeSec}" stroke-width="0.7"/>`;
        }
      });
    } else if (th.id === 'industrial_cogs') {
      const teeth = Math.max(16, (lm.wheel && lm.wheel.splits >= 4 ? lm.wheel.splits * 3 : 20));
      let cogD = '';
      for (let i = 0; i < teeth; i++) {
        const a0 = (i * 360) / teeth;
        const a1 = a0 + 360 / (teeth * 3.2);
        const a2 = a0 + 360 / (teeth * 1.9);
        const p0 = polarPt(cx, cy, rOut + 1.5, a0);
        const p1 = polarPt(cx, cy, rOut + 7.5, a1);
        const p2 = polarPt(cx, cy, rOut + 7.5, a2);
        const p3 = polarPt(cx, cy, rOut + 1.5, a2 + 360 / (teeth * 4.5));
        cogD += `${i === 0 ? 'M' : 'L'} ${p0.x.toFixed(1)} ${p0.y.toFixed(1)} L ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} L ${p2.x.toFixed(1)} ${p2.y.toFixed(1)} L ${p3.x.toFixed(1)} ${p3.y.toFixed(1)} `;
      }
      art += `<path d="${cogD}Z" fill="${contourOnly ? 'none' : '#334155'}" fill-opacity="0.38" stroke="${strokeMain}" stroke-width="1.05"/>`;
      art += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(rOut + 13).toFixed(1)}" fill="none" stroke="${strokeSec}" stroke-width="0.7" stroke-dasharray="3 2.5" opacity="0.65"/>`;
      // Secondary corner gears
      [[gx + 14, gy + 14, 12], [gx + gw - 14, gy + gh - 14, 15]].forEach(([gcx, gcy, gr]) => {
        art += `<circle cx="${gcx.toFixed(1)}" cy="${gcy.toFixed(1)}" r="${gr}" fill="none" stroke="${strokeSec}" stroke-width="1.2" opacity="0.5"/>`;
        art += `<circle cx="${gcx.toFixed(1)}" cy="${gcy.toFixed(1)}" r="${(gr + 3.2).toFixed(1)}" fill="none" stroke="${strokeMain}" stroke-width="2.0" stroke-dasharray="2.5 2.5" opacity="0.45"/>`;
      });
      // Slider Gear Racks aligned directly to Step 1 splits
      (lm.bars || []).forEach(b => {
        if (b.type === 'vbar') {
          const rx = b.x - 2.4;
          for (let y = b.y; y <= b.y + b.h; y += 5) {
            art += `<line x1="${rx.toFixed(1)}" y1="${y.toFixed(1)}" x2="${(rx - 2.6).toFixed(1)}" y2="${y.toFixed(1)}" stroke="${strokeMain}" stroke-width="1.0" opacity="0.72"/>`;
            art += `<line x1="${(b.x + b.w + 2.4).toFixed(1)}" y1="${y.toFixed(1)}" x2="${(b.x + b.w + 5.0).toFixed(1)}" y2="${y.toFixed(1)}" stroke="${strokeMain}" stroke-width="1.0" opacity="0.72"/>`;
          }
        }
      });
      art += barDividers(strokeMain, 1.0);
    } else if (th.id === 'art_deco_filigree') {
      for (let i = 0; i < 24; i++) {
        const a = i * 15;
        const p1 = polarPt(cx, cy, rOut + 2, a);
        const p2 = polarPt(cx, cy, Math.max(gw, gh) * 0.72, a);
        art += `<line x1="${p1.x.toFixed(1)}" y1="${p1.y.toFixed(1)}" x2="${p2.x.toFixed(1)}" y2="${p2.y.toFixed(1)}" stroke="${strokeMain}" stroke-width="${i % 3 === 0 ? 1.15 : 0.45}" opacity="0.45"/>`;
      }
      art += `<rect x="${(gx + 3.5).toFixed(1)}" y="${(gy + 3.5).toFixed(1)}" width="${(gw - 7).toFixed(1)}" height="${(gh - 7).toFixed(1)}" rx="6" fill="none" stroke="${strokeMain}" stroke-width="1.15"/>`;
      art += `<rect x="${(gx + 6.5).toFixed(1)}" y="${(gy + 6.5).toFixed(1)}" width="${(gw - 13).toFixed(1)}" height="${(gh - 13).toFixed(1)}" rx="4" fill="none" stroke="${strokeSec}" stroke-width="0.6" opacity="0.72"/>`;
      art += barDividers(strokeMain, 0.9);
    } else if (th.id === 'kintsugi_waves') {
      for (let i = 0; i < 6; i++) {
        const y0 = gy + (gh * (i + 0.5)) / 6;
        art += `<path d="M ${gx} ${y0.toFixed(1)} Q ${(gx + gw * 0.25).toFixed(1)} ${(y0 - 9).toFixed(1)} ${(gx + gw * 0.52).toFixed(1)} ${(y0 + 3).toFixed(1)} T ${(gx + gw).toFixed(1)} ${(y0 - 4).toFixed(1)}" fill="none" stroke="${i % 2 ? strokeMain : strokeSec}" stroke-width="${i % 2 ? 1.45 : 0.85}" opacity="${i % 2 ? 0.75 : 0.35}"/>`;
      }
      art += `<path d="M ${(gx + gw * 0.12).toFixed(1)} ${gy} L ${(cx - 14).toFixed(1)} ${cy.toFixed(1)} L ${(gx + gw * 0.86).toFixed(1)} ${(gy + gh).toFixed(1)}" fill="none" stroke="${strokeMain}" stroke-width="1.25" opacity="0.7"/>`;
      art += barDividers(strokeMain, 0.8);
    } else if (th.id === 'monstera_atrium') {
      const leafPos = [[gx + 8, gy + 16, -32], [gx + gw - 8, gy + 16, 32], [gx + 10, gy + gh - 16, -142], [gx + gw - 10, gy + gh - 16, 142]];
      leafPos.forEach(([lx, ly, rot]) => {
        art += `<g transform="translate(${lx.toFixed(1)},${ly.toFixed(1)}) rotate(${rot})">
          <path d="M 0 0 C -11 -8 -12 -24 0 -30 C 12 -24 11 -8 0 0 Z" fill="${contourOnly ? 'none' : '#059669'}" fill-opacity="0.46" stroke="${strokeMain}" stroke-width="0.95"/>
          <line x1="0" y1="0" x2="0" y2="-28" stroke="${strokeSec}" stroke-width="0.75"/>
          <line x1="0" y1="-10" x2="-6" y2="-15" stroke="${bgCol}" stroke-width="1.1"/>
          <line x1="0" y1="-17" x2="6" y2="-21" stroke="${bgCol}" stroke-width="1.1"/>
        </g>`;
      });
      art += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(rOut + 4).toFixed(1)}" fill="none" stroke="${strokeMain}" stroke-width="0.85" stroke-dasharray="5 3" opacity="0.6"/>`;
      art += barDividers(strokeMain, 0.7);
    } else if (th.id === 'titanium_precision') {
      if (!contourOnly) {
        for (let y = gy; y < gy + gh; y += 2.5) {
          art += `<line x1="${gx}" y1="${y.toFixed(1)}" x2="${gx + gw}" y2="${y.toFixed(1)}" stroke="#94a3b8" stroke-width="0.45" opacity="${((y % 5 === 0) ? 0.16 : 0.08)}"/>`;
        }
      }
      art += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(rOut + 5).toFixed(1)}" fill="none" stroke="${strokeMain}" stroke-width="0.8" stroke-dasharray="1.5 2"/>`;
      art += barDividers(strokeMain, 0.9);
    } else if (th.id === 'season_spring') {
      for (let i = 0; i < 14; i++) {
        const a = i * 25.7;
        const p = polarPt(cx, cy, rOut + 7 + (i % 3) * 6, a);
        art += `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3.4" fill="${contourOnly ? 'none' : '#f472b6'}" fill-opacity="0.5" stroke="${strokeMain}" stroke-width="0.65"/>`;
      }
      art += `<path d="M ${gx} ${(gy + 22).toFixed(1)} Q ${(gx + gw * 0.35).toFixed(1)} ${(gy + 6).toFixed(1)} ${(gx + gw * 0.72).toFixed(1)} ${(gy + 24).toFixed(1)}" fill="none" stroke="${contourOnly ? strokeMain : '#831843'}" stroke-width="1.4" opacity="0.55"/>`;
      art += barDividers(strokeMain, 0.7);
    } else if (th.id === 'season_summer') {
      for (let i = 0; i < 16; i++) {
        const p1 = polarPt(cx, cy, rOut + 2, i * 22.5);
        const p2 = polarPt(cx, cy, rOut + 15, i * 22.5);
        art += `<line x1="${p1.x.toFixed(1)}" y1="${p1.y.toFixed(1)}" x2="${p2.x.toFixed(1)}" y2="${p2.y.toFixed(1)}" stroke="${strokeSec}" stroke-width="1.35" stroke-linecap="round" opacity="0.68"/>`;
      }
      for (let w = 0; w < 3; w++) {
        const yy = gy + gh - 18 + w * 6;
        art += `<path d="M ${gx} ${yy} Q ${(gx + gw * 0.25).toFixed(1)} ${(yy - 4).toFixed(1)} ${(gx + gw * 0.5).toFixed(1)} ${yy} T ${(gx + gw).toFixed(1)} ${yy}" fill="none" stroke="${strokeMain}" stroke-width="1.2" opacity="0.6"/>`;
      }
      art += barDividers(strokeMain, 0.7);
    } else if (th.id === 'season_autumn') {
      const mPts = [[gx + 10, gy + 18], [gx + gw - 10, gy + 20], [gx + 14, gy + gh - 18], [gx + gw - 14, gy + gh - 18], [cx, gy + 14]];
      mPts.forEach(([mx, my], idx) => {
        art += `<g transform="translate(${mx.toFixed(1)},${my.toFixed(1)}) rotate(${idx * 27 - 30})">
          <path d="M 0 -8 L 2.5 -2.5 L 8 -2 L 3.2 2 L 5 7.5 L 0 4 L -5 7.5 L -3.2 2 L -8 -2 L -2.5 -2.5 Z" fill="${contourOnly ? 'none' : (idx % 2 ? '#ea580c' : '#d97706')}" fill-opacity="0.58" stroke="${strokeMain}" stroke-width="0.7"/>
        </g>`;
      });
      art += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(rOut + 5).toFixed(1)}" fill="none" stroke="${strokeSec}" stroke-width="1.0" opacity="0.55"/>`;
      art += barDividers(strokeMain, 0.75);
    } else if (th.id === 'season_winter') {
      for (let i = 0; i < 6; i++) {
        const a = i * 60;
        const p1 = polarPt(cx, cy, rIn * 0.4, a);
        const p2 = polarPt(cx, cy, rOut + 12, a);
        art += `<line x1="${p1.x.toFixed(1)}" y1="${p1.y.toFixed(1)}" x2="${p2.x.toFixed(1)}" y2="${p2.y.toFixed(1)}" stroke="${strokeMain}" stroke-width="1.0" opacity="0.62"/>`;
        const bPt = polarPt(cx, cy, rOut + 6, a);
        const bL = polarPt(cx, cy, rOut + 11, a - 14);
        const bR = polarPt(cx, cy, rOut + 11, a + 14);
        art += `<path d="M ${bL.x.toFixed(1)} ${bL.y.toFixed(1)} L ${bPt.x.toFixed(1)} ${bPt.y.toFixed(1)} L ${bR.x.toFixed(1)} ${bR.y.toFixed(1)}" fill="none" stroke="${strokeSec}" stroke-width="0.8"/>`;
      }
      art += barDividers(strokeMain, 0.75);
    } else if (th.id === 'holiday_christmas') {
      art += `<rect x="${(gx + 3.5).toFixed(1)}" y="${(gy + 3.5).toFixed(1)}" width="${(gw - 7).toFixed(1)}" height="${(gh - 7).toFixed(1)}" rx="6" fill="none" stroke="${strokeSec}" stroke-width="1.8" stroke-dasharray="6 3"/>`;
      [[gx + 12, gy + 12], [gx + gw - 12, gy + 12], [cx, gy + 10], [gx + 12, gy + gh - 12], [gx + gw - 12, gy + gh - 12]].forEach(([sx, sy]) => {
        art += `<path d="M ${sx} ${(sy - 5).toFixed(1)} L ${(sx + 1.5).toFixed(1)} ${(sy - 1.5).toFixed(1)} L ${(sx + 5).toFixed(1)} ${sy} L ${(sx + 1.5).toFixed(1)} ${(sy + 1.5).toFixed(1)} L ${sx} ${(sy + 5).toFixed(1)} L ${(sx - 1.5).toFixed(1)} ${(sy + 1.5).toFixed(1)} L ${(sx - 5).toFixed(1)} ${sy} L ${(sx - 1.5).toFixed(1)} ${(sy - 1.5).toFixed(1)} Z" fill="${contourOnly ? 'none' : '#fbbf24'}" stroke="${strokeMain}" stroke-width="0.6"/>`;
      });
      art += barDividers(strokeMain, 0.75);
    } else if (th.id === 'holiday_easter') {
      for (let i = 0; i < 12; i++) {
        const a = i * 30;
        const p = polarPt(cx, cy, rOut + 8, a);
        art += `<ellipse cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" rx="3.2" ry="4.4" transform="rotate(${a.toFixed(1)} ${p.x.toFixed(1)} ${p.y.toFixed(1)})" fill="${contourOnly ? 'none' : (i % 2 ? '#bae6fd' : '#fef08a')}" fill-opacity="0.58" stroke="${strokeMain}" stroke-width="0.65"/>`;
      }
      art += `<path d="M ${gx} ${(gy + gh - 14).toFixed(1)} Q ${(gx + gw * 0.25).toFixed(1)} ${(gy + gh - 24).toFixed(1)} ${(gx + gw * 0.5).toFixed(1)} ${(gy + gh - 14).toFixed(1)} T ${(gx + gw).toFixed(1)} ${(gy + gh - 14).toFixed(1)}" fill="none" stroke="${strokeSec}" stroke-width="1.3"/>`;
      art += barDividers(strokeMain, 0.7);
    }

    const wrapped = `<g transform="translate(${(cx + panX).toFixed(2)},${(cy + panY).toFixed(2)}) scale(${scale.toFixed(3)}) translate(${(-cx).toFixed(2)},${(-cy).toFixed(2)})" opacity="${opA}">${art}</g>`;
    if (o.rawInner) return wrapped;
    return svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${lm.viewBox}">${out}${wrapped}</svg>`);
  }

  function buildAiPromptForLayout(modelOrId, touchZones, facia, styleDesc) {
    const lm = extractStencilLayoutMetrics(modelOrId, touchZones, facia);
    const keepClear = lm.safeZones.slice(0, 12).map(z => `- ${z.label}: x=${z.pct.x}% y=${z.pct.y}% w=${z.pct.w}% h=${z.pct.h}%`).join('\n');
    const style = styleDesc || 'minimalist architectural botanical & warm gold filigree';
    return `Create a flat print-ready smart wall switch overlay background for MiBoxer ${lm.modelId} (${lm.width_mm}mm x ${lm.height_mm}mm, 300 DPI, aspect ratio ${(lm.width_mm / lm.height_mm).toFixed(2)}:1, 2mm bleed on all sides).
Style: ${style}.
CRITICAL — Keep these control safe zones low-contrast, clean, and uncluttered so white/luminous button icons stay crisp:
${keepClear}
Do NOT render any text, letters, numbers, logos, drop shadows, or perspective mockups. Flat top-down 2D graphic only.`;
  }

  const StencilArtEngine = {
    THEMES: STENCIL_DYNAMIC_THEMES,
    extractLayoutMetrics: extractStencilLayoutMetrics,
    renderDynamicStencilThemeSvg,
    buildAiPromptForLayout
  };

  function buildDynamicFaciaArtwork(modelOrId, touchZones, presetId, artOpts) {
    const dynMatch = STENCIL_DYNAMIC_THEMES.find(t => t.id === presetId);
    if (dynMatch) {
      const lm = extractStencilLayoutMetrics(modelOrId, touchZones, artOpts && artOpts.facia);
      return renderDynamicStencilThemeSvg(presetId, lm, artOpts);
    }
    const m = typeof modelOrId === 'string' ? (MODELS.find(x => x.id === modelOrId) || MODELS[0]) : (modelOrId || MODELS[0]);
    const bp = getPanelBlueprint(m);
    const gx = bp.glass.x, gy = bp.glass.y, gw = bp.glass.w, gh = bp.glass.h;
    const tz = touchZones || {};
    const ao = artOpts || {};
    const motifScale = Math.max(0.35, Math.min(2.6, Number(ao.scale ?? 100) / 100));
    const motifPanX = (Number(ao.x ?? 0) / 100) * gw;
    const motifPanY = (Number(ao.y ?? 0) / 100) * gh;
    const customBg = (ao.bgColor && /^#[0-9a-fA-F]{6}$/.test(ao.bgColor)) ? ao.bgColor : null;

    const ringSlot = bp.slots.find(s => s.type === 'ring');
    const barSlots = bp.slots.filter(s => s.type === 'vbar' || s.type === 'hbar');
    const discreteSlots = bp.slots.filter(s => s.type === 'circle' || s.type === 'rect' || s.type === 'rocker');

    const getSegInfo = (slot) => {
      if (!slot || !slot.surf) return { enabled: false, n: 1, off: 0 };
      const sc = tz[slot.surf];
      if (sc && sc.enabled && Number(sc.segments) >= 2) {
        return { enabled: true, n: Number(sc.segments), off: Number(sc.offset_deg ?? sc.offsetDeg ?? 0) };
      }
      return { enabled: false, n: 1, off: 0 };
    };

    // Universal motif pivot for ANY model (K6 shifted hub, Ring center, or Strip upper focal center)
    const pivBaseX = ringSlot ? ringSlot.cx : (gx + gw / 2);
    const pivBaseY = (m.layout === 'k_display') ? 95 : (ringSlot ? ringSlot.cy : (barSlots.length ? (barSlots[0].y + barSlots[0].h / 2 + 8) : (gy + gh * 0.42)));
    const wrapMotifTransform = (innerSvg) =>
      `<g transform="translate(${(pivBaseX + motifPanX).toFixed(2)},${(pivBaseY + motifPanY).toFixed(2)}) scale(${motifScale.toFixed(3)}) translate(${(-pivBaseX).toFixed(2)},${(-pivBaseY).toFixed(2)})">${innerSvg}</g>`;

    // Helper: Find lowest row/cluster of discrete buttons so stems & leaves cradle ANY layout (B0, B8, U1..U3, B1..B4, M4, K6, S-Puck)
    const lowerBtns = discreteSlots.filter(ds => {
      const yMid = ds.cy !== undefined ? ds.cy : (ds.y + ds.h / 2);
      return ringSlot ? (Math.hypot((ds.cx !== undefined ? ds.cx : (ds.x + ds.w / 2)) - ringSlot.cx, yMid - ringSlot.cy) > ringSlot.rIn + 4) : (yMid > gy + gh * 0.44);
    });

    // -------------------------------------------------------------------------
    // PRESET A: GOLDEN SUNFLOWER + LIVING GREEN STEM & BUTTON-CRADLING LEAVES (All Models!)
    // -------------------------------------------------------------------------
    if (presetId === 'botanical_stem_auto') {
      const baseBg = customBg || '#071f18';
      let out = `<rect x="${gx}" y="${gy}" width="${gw}" height="${gh}" fill="${baseBg}"/>`;
      out += `<defs>
        <radialGradient id="lfGlow" cx="50%" cy="44%" r="58%">
          <stop offset="0%" stop-color="#facc15" stop-opacity="0.28"/>
          <stop offset="60%" stop-color="#10b981" stop-opacity="0.14"/>
          <stop offset="100%" stop-color="${baseBg}" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="lfBlade" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stop-color="#065f46"/><stop offset="52%" stop-color="#10b981"/><stop offset="100%" stop-color="#6ee7b7"/>
        </linearGradient>
        <linearGradient id="sfGoldOuter" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stop-color="#d97706"/><stop offset="50%" stop-color="#facc15"/><stop offset="100%" stop-color="#fef08a"/>
        </linearGradient>
        <linearGradient id="sfGoldInner" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stop-color="#b45309"/><stop offset="55%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#fde047"/>
        </linearGradient>
      </defs>`;
      out += `<circle cx="${pivBaseX.toFixed(1)}" cy="${pivBaseY.toFixed(1)}" r="${(Math.max(gw, gh) * 0.56).toFixed(1)}" fill="url(#lfGlow)"/>`;

      let motif = '';
      const cxM = ringSlot ? ringSlot.cx : (gx + gw / 2);
      const stemBotY = gy + gh - 2;
      const stemTopY = ringSlot
        ? (ringSlot.cy + ringSlot.rOut - 2)
        : (barSlots.length ? (barSlots[barSlots.length - 1].y + barSlots[barSlots.length - 1].h + 3) : (gy + gh * 0.44));

      // 1) LIVING GREEN STEM + BRANCHING GREEN LEAVES OVERLAPPING EACH LOWER BUTTON!
      if (stemBotY - stemTopY > 10) {
        // Organic S-curve main green stem flowing from bottom edge right up into the flower calyx!
        motif += `<path d="M ${cxM.toFixed(1)} ${stemBotY.toFixed(1)} C ${(cxM - 8).toFixed(1)} ${(stemBotY - (stemBotY - stemTopY) * 0.35).toFixed(1)}, ${(cxM + 7).toFixed(1)} ${(stemTopY + (stemBotY - stemTopY) * 0.32).toFixed(1)}, ${cxM.toFixed(1)} ${stemTopY.toFixed(1)}" fill="none" stroke="#10b981" stroke-width="3.0" stroke-linecap="round"/>`;
        motif += `<path d="M ${cxM.toFixed(1)} ${stemBotY.toFixed(1)} C ${(cxM - 8).toFixed(1)} ${(stemBotY - (stemBotY - stemTopY) * 0.35).toFixed(1)}, ${(cxM + 7).toFixed(1)} ${(stemTopY + (stemBotY - stemTopY) * 0.32).toFixed(1)}, ${cxM.toFixed(1)} ${stemTopY.toFixed(1)}" fill="none" stroke="#6ee7b7" stroke-width="1.1" stroke-linecap="round" opacity="0.8"/>`;

        // Branch a dedicated green leaf from the stem out through/under EVERY lower button so each button sits nestled on its own leaf!
        lowerBtns.forEach((ds) => {
          const bx = ds.cx !== undefined ? ds.cx : (ds.x + ds.w / 2);
          const by = ds.cy !== undefined ? ds.cy : (ds.y + ds.h / 2);
          const br = ds.r !== undefined ? ds.r : (Math.max(ds.w, ds.h) * 0.52);
          const dx = bx - cxM;
          const sign = dx < -2 ? -1 : (dx > 2 ? 1 : 0);
          // Node on central stem slightly below the button's row so the leaf sweeps upward & outward across the button!
          const nodeY = Math.min(stemBotY - 3, Math.max(stemTopY + 3, by + 11));
          const nodeX = cxM + (sign * 1.5);
          const vx = bx - nodeX;
          const vy = by - nodeY;
          const dist = Math.hypot(vx, vy);
          const ang = (Math.atan2(vx, -vy) * 180 / Math.PI + 360) % 360;
          const leafLen = dist + br + 5.5;
          // Sub-petiole twig from main stem to leaf base + lush green leaf blade overlapping the button!
          motif += `<path d="M ${cxM.toFixed(1)} ${(Math.min(stemBotY - 2, nodeY + 4)).toFixed(1)} Q ${(cxM + vx * 0.32).toFixed(1)} ${(nodeY + 1).toFixed(1)} ${bx.toFixed(1)} ${by.toFixed(1)}" fill="none" stroke="#10b981" stroke-width="1.35" stroke-linecap="round" opacity="0.82"/>`;
          const dLeaf = radialPetalPath(nodeX, nodeY, 1.5, ang, leafLen, 21, 0.56);
          const tipPt = polarPt(nodeX, nodeY, leafLen * 0.88, ang);
          motif += `<path d="${dLeaf}" fill="url(#lfBlade)" stroke="#6ee7b7" stroke-width="0.9" opacity="0.90"/>`;
          motif += `<line x1="${nodeX.toFixed(1)}" y1="${nodeY.toFixed(1)}" x2="${tipPt.x.toFixed(1)}" y2="${tipPt.y.toFixed(1)}" stroke="#a7f3d0" stroke-width="0.7" opacity="0.72"/>`;
        });

        // Two small green calyx sepal leaves hugging the base of the yellow sunflower head
        motif += `<path d="${radialPetalPath(cxM - 2, stemTopY + 3, 0, -52, 18, 17, 0.55)}" fill="url(#lfBlade)" stroke="#6ee7b7" stroke-width="0.85" opacity="0.92"/>`;
        motif += `<path d="${radialPetalPath(cxM + 2, stemTopY + 3, 0,  52, 18, 17, 0.55)}" fill="url(#lfBlade)" stroke="#6ee7b7" stroke-width="0.85" opacity="0.92"/>`;
      }

      // 2) GOLDEN YELLOW SUNFLOWER PETALS ON THE RING / CROWN!
      if (ringSlot) {
        const seg = getSegInfo(ringSlot);
        const nOuter = seg.enabled ? seg.n : 6;
        const offDeg = seg.enabled ? seg.off : (nOuter === 4 ? -45 : -180 / nOuter);
        const span = 360 / nOuter;
        for (let i = 0; i < nOuter; i++) {
          const midA = offDeg + (i + 0.5) * span;
          const hw = Math.min(41, span * 0.46);
          const dPet = radialPetalPath(ringSlot.cx, ringSlot.cy, Math.max(10, ringSlot.rIn - 1.2), midA, ringSlot.rOut + 1.8, hw, 0.62);
          const v1 = polarPt(ringSlot.cx, ringSlot.cy, ringSlot.rIn + 2, midA);
          const v2 = polarPt(ringSlot.cx, ringSlot.cy, ringSlot.rOut - 2.2, midA);
          motif += `<path d="${dPet}" fill="url(#sfGoldOuter)" stroke="#ca8a04" stroke-width="1.15"/>`;
          motif += `<line x1="${v1.x.toFixed(1)}" y1="${v1.y.toFixed(1)}" x2="${v2.x.toFixed(1)}" y2="${v2.y.toFixed(1)}" stroke="#a16207" stroke-width="0.9" stroke-linecap="round" opacity="0.58"/>`;
        }
        motif += `<circle cx="${ringSlot.cx}" cy="${ringSlot.cy}" r="${ringSlot.rIn.toFixed(1)}" fill="${baseBg}" stroke="#eab308" stroke-width="1.2"/>`;

        if (m.layout === 'k_display') {
          const hubX = 95, hubY = 103, hubR = 16.0;
          discreteSlots.filter(s => s.key !== 'btn_on' && s.cx !== undefined).forEach(bs => {
            const dx = bs.cx - hubX, dy = bs.cy - hubY;
            const ang = (Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360;
            motif += `<path d="${radialPetalPath(hubX, hubY, hubR - 2, ang, Math.hypot(dx, dy) + bs.r + 3.0, 18.5, 0.66)}" fill="url(#sfGoldInner)" stroke="#d97706" stroke-width="1.0"/>`;
          });
          motif += `<circle cx="${hubX}" cy="${hubY}" r="${hubR}" fill="#3b1d0a" stroke="#eab308" stroke-width="1.8"/>`;
          motif += `<circle cx="${hubX}" cy="${hubY}" r="${(hubR - 3.2).toFixed(1)}" fill="none" stroke="#f59e0b" stroke-width="1.1" stroke-dasharray="2 2" opacity="0.8"/>`;
        } else {
          const centerBtn = discreteSlots.find(s => s.cx === ringSlot.cx && s.cy === ringSlot.cy);
          const hubR = centerBtn ? (centerBtn.r + 3.0) : Math.max(12, ringSlot.rIn * 0.72);
          const innerAround = discreteSlots.filter(s => s !== centerBtn && s.cx !== undefined && Math.hypot(s.cx - ringSlot.cx, s.cy - ringSlot.cy) < ringSlot.rIn);
          innerAround.forEach(bs => {
            const dx = bs.cx - ringSlot.cx, dy = bs.cy - ringSlot.cy;
            const ang = (Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360;
            motif += `<path d="${radialPetalPath(ringSlot.cx, ringSlot.cy, 6, ang, Math.hypot(dx, dy) + bs.r + 2.2, 24, 0.65)}" fill="url(#sfGoldInner)" stroke="#d97706" stroke-width="1.0"/>`;
          });
          if (!innerAround.length) {
            motif += `<circle cx="${ringSlot.cx}" cy="${ringSlot.cy}" r="${hubR.toFixed(1)}" fill="#3b1d0a" stroke="#eab308" stroke-width="1.8"/>`;
            motif += `<circle cx="${ringSlot.cx}" cy="${ringSlot.cy}" r="${Math.max(4, hubR - 3.5).toFixed(1)}" fill="none" stroke="#f59e0b" stroke-width="1.0" stroke-dasharray="2 2.2" opacity="0.8"/>`;
          }
        }
      } else if (barSlots.length) {
        const topBar = barSlots[0];
        const seg = getSegInfo(topBar);
        const nCrown = seg.enabled ? seg.n : 5;
        const crownCx = topBar.x + topBar.w / 2;
        const crownCy = topBar.y + topBar.h + 12;
        for (let i = 0; i < nCrown; i++) {
          const ang = -68 + (i / Math.max(1, nCrown - 1)) * 136;
          motif += `<path d="${radialPetalPath(crownCx, crownCy, 8, ang, topBar.h + 26, 22, 0.6)}" fill="url(#sfGoldOuter)" stroke="#ca8a04" stroke-width="1.05" opacity="0.94"/>`;
        }
      }

      out += wrapMotifTransform(motif);

      // 3) 1:1 HARDWARE-LOCKED BARS & SEMI-TRANSLUCENT LEAF-FRAMED LOWER BUTTONS (So green leaves show right through/under each button!)
      if (bp.cutout) {
        out += `<rect x="${bp.cutout.x - 2}" y="${bp.cutout.y - 2}" width="${bp.cutout.w + 4}" height="${bp.cutout.h + 4}" rx="${(bp.cutout.rx || 3) + 1}" fill="${baseBg}" stroke="#eab308" stroke-width="1.0"/>`;
      }
      barSlots.forEach(bs => {
        const seg = getSegInfo(bs);
        const vert = bs.type === 'vbar';
        if (seg.enabled) {
          const gap = 2.0;
          for (let i = 0; i < seg.n; i++) {
            const idx = vert ? (seg.n - 1 - i) : i;
            const rx = vert ? bs.x : bs.x + idx * ((bs.w + gap) / seg.n);
            const ry = vert ? bs.y + idx * ((bs.h + gap) / seg.n) : bs.y;
            const rw = vert ? bs.w : (bs.w - gap * (seg.n - 1)) / seg.n;
            const rh = vert ? (bs.h - gap * (seg.n - 1)) / seg.n : bs.h;
            out += `<rect x="${(rx - 0.6).toFixed(1)}" y="${(ry - 0.6).toFixed(1)}" width="${(rw + 1.2).toFixed(1)}" height="${(rh + 1.2).toFixed(1)}" rx="${(Math.min(rw, rh, 8) / 2).toFixed(1)}" fill="rgba(6,78,59,0.42)" stroke="#eab308" stroke-width="0.95"/>`;
          }
        } else {
          out += `<rect x="${(bs.x - 0.8).toFixed(1)}" y="${(bs.y - 0.8).toFixed(1)}" width="${(bs.w + 1.6).toFixed(1)}" height="${(bs.h + 1.6).toFixed(1)}" rx="${(Math.min(bs.w, bs.h) / 2 + 0.8).toFixed(1)}" fill="rgba(6,78,59,0.42)" stroke="#eab308" stroke-width="0.95"/>`;
        }
      });
      lowerBtns.forEach(ds => {
        // Translucent dark-emerald tint (`0.28` alpha) so the vivid green leaf overlapping each button shines right through!
        if (ds.type === 'circle') {
          out += `<circle cx="${ds.cx}" cy="${ds.cy}" r="${(ds.r + 1.2).toFixed(1)}" fill="rgba(4,47,36,0.28)" stroke="#6ee7b7" stroke-width="0.95"/>`;
        } else {
          out += `<rect x="${(ds.x - 0.9).toFixed(1)}" y="${(ds.y - 0.9).toFixed(1)}" width="${(ds.w + 1.8).toFixed(1)}" height="${(ds.h + 1.8).toFixed(1)}" rx="${((ds.rx || 4) + 0.9).toFixed(1)}" fill="rgba(4,47,36,0.28)" stroke="#6ee7b7" stroke-width="0.95"/>`;
        }
      });
      return svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${gx} ${gy} ${gw} ${gh}">${out}</svg>`);
    }

    // -------------------------------------------------------------------------
    // PRESET 1 / B / C: COROLLA PETAL FAMILY (Sunflower / Rose Lotus & Stem / Sapphire Aurora) — All Models!
    // -------------------------------------------------------------------------
    if (presetId === 'sunflower_auto' || presetId === 'sunflower_6' || presetId === 'sunflower_8' || presetId === 'lotus_stem_auto' || presetId === 'aurora_petal_auto') {
      const isLotus = presetId === 'lotus_stem_auto';
      const isAurora = presetId === 'aurora_petal_auto';
      const baseBg = customBg || (isLotus ? '#131c2e' : isAurora ? '#0b192c' : '#071936');
      const pOuter0 = isLotus ? '#be185d' : isAurora ? '#0369a1' : '#eab308';
      const pOuter1 = isLotus ? '#f472b6' : isAurora ? '#38bdf8' : '#facc15';
      const pOuter2 = isLotus ? '#fce7f3' : isAurora ? '#e0f2fe' : '#fef08a';
      const pInner0 = isLotus ? '#9d174d' : isAurora ? '#1d4ed8' : '#b45309';
      const pInner1 = isLotus ? '#ec4899' : isAurora ? '#0ea5e9' : '#f59e0b';
      const pStroke = isLotus ? '#f472b6' : isAurora ? '#38bdf8' : '#ca8a04';
      const pVein   = isLotus ? '#9d174d' : isAurora ? '#0369a1' : '#a16207';
      const hubFill = isLotus ? '#3b0a26' : isAurora ? '#0c2d48' : '#3b1d0a';
      const podFill = isLotus ? 'rgba(80,18,52,0.55)' : isAurora ? 'rgba(12,45,72,0.58)' : '#12312b';

      let out = `<rect x="${gx}" y="${gy}" width="${gw}" height="${gh}" fill="${baseBg}"/>`;
      const glowCx = pivBaseX;
      const glowCy = (m.layout === 'k_display') ? 103 : pivBaseY;
      out += `<defs>
        <radialGradient id="sfGlow" cx="50%" cy="50%" r="55%">
          <stop offset="0%" stop-color="${pOuter1}" stop-opacity="0.30"/>
          <stop offset="100%" stop-color="${baseBg}" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="sfOuterPet" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stop-color="${pOuter0}"/><stop offset="55%" stop-color="${pOuter1}"/><stop offset="100%" stop-color="${pOuter2}"/>
        </linearGradient>
        <linearGradient id="sfInnerPet" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stop-color="${pInner0}"/><stop offset="52%" stop-color="${pInner1}"/><stop offset="100%" stop-color="${pOuter2}"/>
        </linearGradient>
        <linearGradient id="sfStemLeaf" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stop-color="#065f46"/><stop offset="60%" stop-color="#10b981"/><stop offset="100%" stop-color="#6ee7b7"/>
        </linearGradient>
      </defs>`;
      out += `<circle cx="${glowCx}" cy="${glowCy}" r="${(Math.max(gw, gh) * 0.52).toFixed(1)}" fill="url(#sfGlow)"/>`;

      let motif = '';
      // Optional emerald stem & paired leaves rising from bottom bezel on Lotus preset (adapts to B0, B8, U-series, B-strips!)
      if (isLotus) {
        const cxStem = gx + gw / 2;
        const sy0 = gy + gh - 3;
        const sy1 = ringSlot ? (ringSlot.cy + ringSlot.rOut - 2) : (gy + gh * 0.46);
        if (sy0 - sy1 > 12) {
          motif += `<path d="M ${cxStem.toFixed(1)} ${sy0.toFixed(1)} Q ${(cxStem - 6).toFixed(1)} ${((sy0 + sy1) / 2).toFixed(1)} ${cxStem.toFixed(1)} ${sy1.toFixed(1)}" fill="none" stroke="#10b981" stroke-width="2.2" stroke-linecap="round" opacity="0.85"/>`;
          motif += `<path d="${radialPetalPath(cxStem - 2, sy1 + Math.min(14, (sy0 - sy1) * 0.35), 0, -64, Math.min(28, gw * 0.16), 20, 0.56)}" fill="url(#sfStemLeaf)" stroke="#6ee7b7" stroke-width="0.85" opacity="0.88"/>`;
          motif += `<path d="${radialPetalPath(cxStem + 2, sy1 + Math.min(14, (sy0 - sy1) * 0.35), 0,  64, Math.min(28, gw * 0.16), 20, 0.56)}" fill="url(#sfStemLeaf)" stroke="#6ee7b7" stroke-width="0.85" opacity="0.88"/>`;
        }
      }

      if (ringSlot) {
        const seg = getSegInfo(ringSlot);
        const nOuter = seg.enabled ? seg.n : (presetId === 'sunflower_8' ? 8 : 6);
        const offDeg = seg.enabled ? seg.off : (nOuter === 4 ? -45 : -180 / nOuter);
        const span = 360 / nOuter;

        // 1) OUTER COROLLA PETALS: Locked to outer ring center & exact segment count/rotation on ALL ring models!
        for (let i = 0; i < nOuter; i++) {
          const midA = offDeg + (i + 0.5) * span;
          const hw = Math.min(41, span * 0.46);
          const rStart = Math.max(10, ringSlot.rIn - 1.2);
          const rTip = ringSlot.rOut - 0.2;
          const dPet = radialPetalPath(ringSlot.cx, ringSlot.cy, rStart, midA, rTip, hw, 0.62);
          const veinP1 = polarPt(ringSlot.cx, ringSlot.cy, ringSlot.rIn + 2, midA);
          const veinP2 = polarPt(ringSlot.cx, ringSlot.cy, rTip - 3.2, midA);
          motif += `<path d="${dPet}" fill="url(#sfOuterPet)" stroke="${pStroke}" stroke-width="1.15"/>`;
          motif += `<line x1="${veinP1.x.toFixed(1)}" y1="${veinP1.y.toFixed(1)}" x2="${veinP2.x.toFixed(1)}" y2="${veinP2.y.toFixed(1)}" stroke="${pVein}" stroke-width="0.9" stroke-linecap="round" opacity="0.55"/>`;
        }
        motif += `<circle cx="${ringSlot.cx}" cy="${ringSlot.cy}" r="${ringSlot.rIn.toFixed(1)}" fill="${baseBg}" stroke="${pStroke}" stroke-width="1.15"/>`;

        // 2) INNER COROLLA & SEED CENTER (K6 shifted hub vs S1/S2 4-button inner ring vs B0/B8/FUT center button):
        if (m.layout === 'k_display') {
          const hubX = 95, hubY = 103, hubR = 16.2;
          const innerBtns = discreteSlots.filter(s => s.key !== 'btn_on' && s.cx !== undefined);
          innerBtns.forEach(bs => {
            const dx = bs.cx - hubX, dy = bs.cy - hubY;
            const dist = Math.hypot(dx, dy);
            const ang = (Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360;
            const dIn = radialPetalPath(hubX, hubY, hubR - 2, ang, dist + bs.r + 3.2, 18.5, 0.66);
            motif += `<path d="${dIn}" fill="url(#sfInnerPet)" stroke="${pStroke}" stroke-width="1.0"/>`;
            motif += `<circle cx="${bs.cx}" cy="${bs.cy}" r="${(bs.r + 1.4).toFixed(1)}" fill="rgba(15,23,42,0.28)" stroke="${pOuter2}" stroke-width="0.7" opacity="0.75"/>`;
          });
          motif += `<circle cx="${hubX}" cy="${hubY}" r="${hubR}" fill="${hubFill}" stroke="${pStroke}" stroke-width="1.8"/>`;
          motif += `<circle cx="${hubX}" cy="${hubY}" r="${(hubR - 3.2).toFixed(1)}" fill="none" stroke="${pOuter1}" stroke-width="1.1" stroke-dasharray="2 2" opacity="0.75"/>`;
        } else {
          const centerBtn = discreteSlots.find(s => s.cx === ringSlot.cx && s.cy === ringSlot.cy);
          const hubR = centerBtn ? (centerBtn.r + 3.0) : Math.max(12, ringSlot.rIn * 0.72);
          const innerAround = discreteSlots.filter(s => s !== centerBtn && s.cx !== undefined && Math.hypot(s.cx - ringSlot.cx, s.cy - ringSlot.cy) < ringSlot.rIn);
          innerAround.forEach(bs => {
            const dx = bs.cx - ringSlot.cx, dy = bs.cy - ringSlot.cy;
            const dist = Math.hypot(dx, dy);
            const ang = (Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360;
            motif += `<path d="${radialPetalPath(ringSlot.cx, ringSlot.cy, 6, ang, dist + bs.r + 2.2, 24, 0.65)}" fill="url(#sfInnerPet)" stroke="${pStroke}" stroke-width="1.0"/>`;
          });
          if (!innerAround.length) {
            motif += `<circle cx="${ringSlot.cx}" cy="${ringSlot.cy}" r="${hubR.toFixed(1)}" fill="${hubFill}" stroke="${pStroke}" stroke-width="1.8"/>`;
            motif += `<circle cx="${ringSlot.cx}" cy="${ringSlot.cy}" r="${Math.max(4, hubR - 3.5).toFixed(1)}" fill="none" stroke="${pOuter1}" stroke-width="1.0" stroke-dasharray="2 2.2" opacity="0.75"/>`;
          }
        }
      } else if (barSlots.length) {
        // Strip-only capacitive panels (B1..B4, U1..U3, M4, B5): Render radial half-corolla petals behind the top segmented bar!
        const topBar = barSlots[0];
        const seg = getSegInfo(topBar);
        const nCrown = seg.enabled ? seg.n : 5;
        const crownCx = topBar.x + topBar.w / 2;
        const crownCy = topBar.y + topBar.h + 12;
        for (let i = 0; i < nCrown; i++) {
          const ang = -68 + (i / Math.max(1, nCrown - 1)) * 136;
          motif += `<path d="${radialPetalPath(crownCx, crownCy, 8, ang, topBar.h + 26, 22, 0.6)}" fill="url(#sfOuterPet)" stroke="${pStroke}" stroke-width="1.0" opacity="0.9"/>`;
        }
      }

      out += wrapMotifTransform(motif);

      // 3) 1:1 HARDWARE-LOCKED BARS, CUTOUTS & LOWER BUTTON PODS (Never distorted by Zoom!)
      if (bp.cutout) {
        out += `<rect x="${bp.cutout.x - 2}" y="${bp.cutout.y - 2}" width="${bp.cutout.w + 4}" height="${bp.cutout.h + 4}" rx="${(bp.cutout.rx || 3) + 1}" fill="${baseBg}" stroke="${pStroke}" stroke-width="1.0"/>`;
      }
      barSlots.forEach(bs => {
        const seg = getSegInfo(bs);
        const vert = bs.type === 'vbar';
        if (seg.enabled) {
          const gap = 2.0;
          for (let i = 0; i < seg.n; i++) {
            const idx = vert ? (seg.n - 1 - i) : i;
            const rx = vert ? bs.x : bs.x + idx * ((bs.w + gap) / seg.n);
            const ry = vert ? bs.y + idx * ((bs.h + gap) / seg.n) : bs.y;
            const rw = vert ? bs.w : (bs.w - gap * (seg.n - 1)) / seg.n;
            const rh = vert ? (bs.h - gap * (seg.n - 1)) / seg.n : bs.h;
            out += `<rect x="${(rx - 0.6).toFixed(1)}" y="${(ry - 0.6).toFixed(1)}" width="${(rw + 1.2).toFixed(1)}" height="${(rh + 1.2).toFixed(1)}" rx="${(Math.min(rw, rh, 8) / 2).toFixed(1)}" fill="url(#sfInnerPet)" stroke="${pOuter2}" stroke-width="0.9" opacity="0.88"/>`;
          }
        } else {
          out += `<rect x="${(bs.x - 0.8).toFixed(1)}" y="${(bs.y - 0.8).toFixed(1)}" width="${(bs.w + 1.6).toFixed(1)}" height="${(bs.h + 1.6).toFixed(1)}" rx="${(Math.min(bs.w, bs.h) / 2 + 0.8).toFixed(1)}" fill="${podFill}" stroke="${pStroke}" stroke-width="1.0" opacity="0.88"/>`;
        }
      });

      lowerBtns.forEach(ds => {
        if (ds.type === 'circle') {
          out += `<circle cx="${ds.cx}" cy="${ds.cy}" r="${(ds.r + 1.5).toFixed(1)}" fill="${podFill}" stroke="${pStroke}" stroke-width="1.0"/>`;
        } else {
          out += `<rect x="${(ds.x - 1.2).toFixed(1)}" y="${(ds.y - 1.2).toFixed(1)}" width="${(ds.w + 2.4).toFixed(1)}" height="${(ds.h + 2.4).toFixed(1)}" rx="${((ds.rx || 4) + 1.2).toFixed(1)}" fill="${podFill}" stroke="${pStroke}" stroke-width="1.0"/>`;
        }
      });

      return svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${gx} ${gy} ${gw} ${gh}">${out}</svg>`);
    }

    // -------------------------------------------------------------------------
    // PRESET 2: SCENIC ENVIRONMENTAL ZONES (Motif-Only Zoom + Custom BG Across All Models!)
    // -------------------------------------------------------------------------
    if (presetId === 'env_zones_auto' || presetId === 'quad_accessible' || presetId === 'b8_banded_rows') {
      const zonePalette = ['#f59e0b', '#38bdf8', '#1e293b', '#10b981', '#fb7185', '#4338ca', '#eab308', '#14b8a6'];
      const innerPalette = ['#d97706', '#0284c7', '#0f172a', '#059669', '#e11d48', '#312e81', '#ca8a04', '#0d9488'];
      const baseBg = customBg || '#0f172a';
      let out = `<rect x="${gx}" y="${gy}" width="${gw}" height="${gh}" fill="${baseBg}"/>`;
      let motif = '';

      if (ringSlot) {
        const seg = getSegInfo(ringSlot);
        const nSeg = seg.enabled ? seg.n : 4;
        const offDeg = seg.enabled ? seg.off : -45;
        const span = 360 / nSeg;
        const rOuter = ringSlot.rOut + 2.0;
        const rInner = ringSlot.rIn;
        const cx = ringSlot.cx, cy = ringSlot.cy;
        const hubR = (m.layout === 'k_display') ? 18.0 : Math.max(13, rInner * 0.36);
        const hubCy = (m.layout === 'k_display') ? 103 : cy;

        for (let i = 0; i < nSeg; i++) {
          const sA = offDeg + i * span, eA = offDeg + (i + 1) * span;
          motif += `<path d="${ringWedgePath(cx, cy, 4, rInner, sA, eA)}" fill="${innerPalette[i % innerPalette.length]}" opacity="0.88"/>`;
        }
        for (let i = 0; i < nSeg; i++) {
          const sA = offDeg + i * span, eA = offDeg + (i + 1) * span;
          motif += `<path d="${ringWedgePath(cx, cy, rInner, rOuter, sA, eA)}" fill="${zonePalette[i % zonePalette.length]}" stroke="#ffffff" stroke-width="1.6"/>`;
        }
        motif += `<circle cx="${cx}" cy="${cy}" r="${rInner.toFixed(1)}" fill="none" stroke="#ffffff" stroke-width="2.2"/>`;
        motif += `<circle cx="${cx}" cy="${hubCy}" r="${hubR.toFixed(1)}" fill="${baseBg}" stroke="#f8fafc" stroke-width="1.6"/>`;
      }
      out += wrapMotifTransform(motif);

      barSlots.forEach((bs, bIdx) => {
        const seg = getSegInfo(bs);
        const vert = bs.type === 'vbar';
        if (seg.enabled) {
          const gap = 2.0;
          for (let i = 0; i < seg.n; i++) {
            const idx = vert ? (seg.n - 1 - i) : i;
            const rx = vert ? bs.x : bs.x + idx * ((bs.w + gap) / seg.n);
            const ry = vert ? bs.y + idx * ((bs.h + gap) / seg.n) : bs.y;
            const rw = vert ? bs.w : (bs.w - gap * (seg.n - 1)) / seg.n;
            const rh = vert ? (bs.h - gap * (seg.n - 1)) / seg.n : bs.h;
            out += `<rect x="${(rx - 1.2).toFixed(1)}" y="${(ry - 1.2).toFixed(1)}" width="${(rw + 2.4).toFixed(1)}" height="${(rh + 2.4).toFixed(1)}" rx="5" fill="${zonePalette[(i + bIdx) % zonePalette.length]}" stroke="#ffffff" stroke-width="1.0" opacity="0.92"/>`;
          }
        } else {
          out += `<rect x="${(bs.x - 1.2).toFixed(1)}" y="${(bs.y - 1.2).toFixed(1)}" width="${(bs.w + 2.4).toFixed(1)}" height="${(bs.h + 2.4).toFixed(1)}" rx="6" fill="${zonePalette[bIdx % zonePalette.length]}" stroke="#ffffff" stroke-width="1.0" opacity="0.72"/>`;
        }
      });

      if (m.layout === 'b8') {
        out += `<rect x="15" y="142" width="160" height="27" rx="6" fill="#f59e0b" opacity="0.92"/>`;
        out += `<rect x="15" y="170.5" width="160" height="29" rx="7" fill="#10b981" opacity="0.90"/>`;
        out += `<rect x="15" y="202" width="160" height="29" rx="7" fill="#38bdf8" opacity="0.90"/>`;
      } else {
        lowerBtns.forEach((ds, dIdx) => {
          const hc = zonePalette[dIdx % zonePalette.length];
          if (ds.type === 'circle') {
            out += `<circle cx="${ds.cx}" cy="${ds.cy}" r="${(ds.r + 1.8).toFixed(1)}" fill="rgba(15,23,42,0.55)" stroke="${hc}" stroke-width="1.4"/>`;
          } else {
            out += `<rect x="${(ds.x - 1.5).toFixed(1)}" y="${(ds.y - 1.5).toFixed(1)}" width="${(ds.w + 3.0).toFixed(1)}" height="${(ds.h + 3.0).toFixed(1)}" rx="${((ds.rx || 4) + 1.5).toFixed(1)}" fill="${hc}" stroke="#ffffff" stroke-width="1.0" opacity="0.88"/>`;
          }
        });
      }
      if (bp.cutout) {
        out += `<rect x="${bp.cutout.x - 2}" y="${bp.cutout.y - 2}" width="${bp.cutout.w + 4}" height="${bp.cutout.h + 4}" rx="${(bp.cutout.rx || 3) + 1}" fill="${baseBg}" stroke="#f8fafc" stroke-width="1.0"/>`;
      }
      return svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${gx} ${gy} ${gw} ${gh}">${out}</svg>`);
    }

    // -------------------------------------------------------------------------
    // PRESET 3: PERKINS LOW-VISION HIGH-CONTRAST YELLOW & BLACK (>80% LRV)
    // -------------------------------------------------------------------------
    if (presetId === 'perkins_auto' || presetId === 'perkins_hc') {
      const baseBg = customBg || '#09090b';
      let out = `<rect x="${gx}" y="${gy}" width="${gw}" height="${gh}" fill="${baseBg}"/>`;
      let motif = '';
      if (ringSlot) {
        const seg = getSegInfo(ringSlot);
        const nSeg = seg.enabled ? seg.n : 4;
        const offDeg = seg.enabled ? seg.off : -45;
        const span = 360 / nSeg;
        for (let i = 0; i < nSeg; i++) {
          const isYellow = (i % 2 === 0);
          motif += `<path d="${ringWedgePath(ringSlot.cx, ringSlot.cy, ringSlot.rIn, ringSlot.rOut + 4, offDeg + i * span, offDeg + (i + 1) * span)}" fill="${isYellow ? '#facc15' : baseBg}" stroke="#facc15" stroke-width="2.0"/>`;
        }
        motif += `<circle cx="${ringSlot.cx}" cy="${ringSlot.cy}" r="${ringSlot.rIn.toFixed(1)}" fill="${baseBg}" stroke="#facc15" stroke-width="2.2"/>`;
      }
      out += wrapMotifTransform(motif);
      barSlots.forEach(bs => {
        const seg = getSegInfo(bs);
        const vert = bs.type === 'vbar';
        if (seg.enabled) {
          const gap = 2.0;
          for (let i = 0; i < seg.n; i++) {
            const idx = vert ? (seg.n - 1 - i) : i;
            const rx = vert ? bs.x : bs.x + idx * ((bs.w + gap) / seg.n);
            const ry = vert ? bs.y + idx * ((bs.h + gap) / seg.n) : bs.y;
            const rw = vert ? bs.w : (bs.w - gap * (seg.n - 1)) / seg.n;
            const rh = vert ? (bs.h - gap * (seg.n - 1)) / seg.n : bs.h;
            out += `<rect x="${(rx - 1).toFixed(1)}" y="${(ry - 1).toFixed(1)}" width="${(rw + 2).toFixed(1)}" height="${(rh + 2).toFixed(1)}" rx="4" fill="${i % 2 === 0 ? '#facc15' : baseBg}" stroke="#facc15" stroke-width="1.8"/>`;
          }
        } else {
          out += `<rect x="${(bs.x - 1).toFixed(1)}" y="${(bs.y - 1).toFixed(1)}" width="${(bs.w + 2).toFixed(1)}" height="${(bs.h + 2).toFixed(1)}" rx="5" fill="${baseBg}" stroke="#facc15" stroke-width="1.8"/>`;
        }
      });
      discreteSlots.forEach(ds => {
        if (ds.type === 'circle') {
          out += `<circle cx="${ds.cx}" cy="${ds.cy}" r="${(ds.r + 1.8).toFixed(1)}" fill="${baseBg}" stroke="#facc15" stroke-width="1.8"/>`;
        } else {
          out += `<rect x="${(ds.x - 1.4).toFixed(1)}" y="${(ds.y - 1.4).toFixed(1)}" width="${(ds.w + 2.8).toFixed(1)}" height="${(ds.h + 2.8).toFixed(1)}" rx="${((ds.rx || 4) + 1).toFixed(1)}" fill="${baseBg}" stroke="#facc15" stroke-width="1.8"/>`;
        }
      });
      return svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${gx} ${gy} ${gw} ${gh}">${out}</svg>`);
    }

    // -------------------------------------------------------------------------
    // PRESET 4: ARCHITECTURAL WALNUT & BRUSHED BRASS INLAY (All Remotes)
    // -------------------------------------------------------------------------
    let out = `<defs>
      <linearGradient id="walnutBg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${customBg || '#3b2112'}"/><stop offset="50%" stop-color="${customBg || '#56321d'}"/><stop offset="100%" stop-color="#29150a"/>
      </linearGradient>
    </defs>
    <rect x="${gx}" y="${gy}" width="${gw}" height="${gh}" fill="url(#walnutBg)"/>`;
    let grain = '';
    for (let k = 1; k <= 7; k++) {
      const yLine = gy + (gh * k) / 8;
      grain += `<path d="M ${gx} ${yLine.toFixed(1)} Q ${(gx + gw * 0.35).toFixed(1)} ${(yLine - 5).toFixed(1)} ${(gx + gw * 0.68).toFixed(1)} ${(yLine + 3).toFixed(1)} T ${gx + gw} ${yLine.toFixed(1)}" fill="none" stroke="rgba(20,10,4,0.34)" stroke-width="1.3"/>`;
    }
    out += wrapMotifTransform(grain);
    if (ringSlot) {
      out += `<circle cx="${ringSlot.cx}" cy="${ringSlot.cy}" r="${(ringSlot.rOut + 1.4).toFixed(1)}" fill="none" stroke="#d4af37" stroke-width="1.6"/>`;
      out += `<circle cx="${ringSlot.cx}" cy="${ringSlot.cy}" r="${Math.max(4, ringSlot.rIn - 1.2).toFixed(1)}" fill="none" stroke="#d4af37" stroke-width="1.2"/>`;
    }
    barSlots.forEach(bs => {
      out += `<rect x="${(bs.x - 1.2).toFixed(1)}" y="${(bs.y - 1.2).toFixed(1)}" width="${(bs.w + 2.4).toFixed(1)}" height="${(bs.h + 2.4).toFixed(1)}" rx="6" fill="rgba(20,12,6,0.45)" stroke="#d4af37" stroke-width="1.2"/>`;
    });
    discreteSlots.forEach(ds => {
      if (ds.type === 'circle') {
        out += `<circle cx="${ds.cx}" cy="${ds.cy}" r="${(ds.r + 1.4).toFixed(1)}" fill="rgba(20,12,6,0.48)" stroke="#d4af37" stroke-width="1.15"/>`;
      } else {
        out += `<rect x="${(ds.x - 1.2).toFixed(1)}" y="${(ds.y - 1.2).toFixed(1)}" width="${(ds.w + 2.4).toFixed(1)}" height="${(ds.h + 2.4).toFixed(1)}" rx="${((ds.rx || 4) + 1).toFixed(1)}" fill="rgba(20,12,6,0.48)" stroke="#d4af37" stroke-width="1.15"/>`;
      }
    });
    return svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${gx} ${gy} ${gw} ${gh}">${out}</svg>`);
  }

  const FACIA_BG_GALLERY = STENCIL_DYNAMIC_THEMES.map(t => ({
    id: t.id,
    category: t.category,
    emoji: t.emoji,
    name: `${t.emoji} ${t.name}`,
    nameZh: `${t.emoji} ${t.nameZh}`,
    dynamic: true, fit: 'stretch', opacity: 96, padAlpha: 20,
    prefTheme: t.prefTheme, prefInnerStyle: t.prefPadStyle,
    bg: t.bg, accent: t.accent, accent2: t.accent2, ink: t.ink
  })).concat([
    {
      id: 'sunflower_auto',
      name: '\uD83C\uDF3B Golden Sunflower Petals (Legacy)',
      dynamic: true, fit: 'stretch', opacity: 96, padAlpha: 18, prefTheme: 'matte_black', prefInnerStyle: 'dark_pill', legacy: true
    },
    {
      id: 'botanical_stem_auto',
      name: '\uD83C\uDF3F Botanical Green Leaves & Living Stem (Legacy)',
      dynamic: true, fit: 'stretch', opacity: 96, padAlpha: 22, prefTheme: 'matte_black', prefInnerStyle: 'dark_pill', legacy: true
    },
    {
      id: 'lotus_stem_auto',
      name: '\uD83E\uDEB7 Rose Lotus Blossom & Emerald Stem Leaves (Legacy)',
      dynamic: true, fit: 'stretch', opacity: 96, padAlpha: 20, prefTheme: 'matte_black', prefInnerStyle: 'dark_pill', legacy: true
    },
    {
      id: 'aurora_petal_auto',
      name: '\uD83D\uDCA0 Sapphire Aurora Corolla Petals (Legacy)',
      dynamic: true, fit: 'stretch', opacity: 96, padAlpha: 20, prefTheme: 'matte_black', prefInnerStyle: 'dark_pill', legacy: true
    },
    {
      id: 'env_zones_auto',
      name: '\uD83E\uDDED Environmental Day / Breeze / Night / Garden (Legacy)',
      dynamic: true, fit: 'stretch', opacity: 95, padAlpha: 20, prefTheme: 'pure_white', prefInnerStyle: 'dark_pill', legacy: true
    },
    {
      id: 'perkins_auto',
      name: '\uD83D\uDC41\uFE0F Perkins Low-Vision Yellow & Black (Legacy)',
      dynamic: true, fit: 'stretch', opacity: 98, padAlpha: 15, prefTheme: 'ink_bw', prefInnerStyle: 'dark_pill', legacy: true
    },
    {
      id: 'brass_inlay_auto',
      name: '\uD83E\uDEB5 Walnut & Brushed Brass Inlay (Legacy)',
      dynamic: true, fit: 'stretch', opacity: 94, padAlpha: 35, prefTheme: 'charcoal_brass', prefInnerStyle: 'dark_pill', legacy: true
    }
  ]);

  const SLIDER_GRAPHICS = {
    none:        { name: 'None (Clean Track & Arrows Only)' },
    brightness:  { name: '\u2600\uFE0F Brightness / Dimmer (Graduated Glow + Dots)' },
    cct:         { name: '\uD83C\uDF21\uFE0F Colour Temp CCT (2700K Warm \u2194 6500K Cool)' },
    hue:         { name: '\uD83C\uDF08 Rainbow Hue Spectrum (RGB Colour Sweep)' },
    saturation:  { name: '\uD83D\uDCA7 Colour Saturation (Pure White \u2194 Vivid Rich)' },
    temperature: { name: '\u2744\uFE0F\uD83D\uDD25 Climate Temperature (Cool Blue \u2194 Warm Red + Ticks)' },
    speed:       { name: '\uD83C\uDF00 Fan / Motor Speed (Progressive Velocity Bars)' },
    height:      { name: '\uD83E\uDE9F Blind / Curtain / Door Height (Louvre Slat Lines)' },
    volume:      { name: '\uD83D\uDD0A Audio Volume / dB Gain (Rising Level Bars)' },
    angle:       { name: '\uD83D\uDCD0 Louvre / Awning / Tilt Angle (Protractor Degree Ticks)' },
    beam_pool:   { name: '\uD83D\uDD26 Spotlight Beam / Pool Width (Spot \u2194 Flood Cone)' },
    water_flow:  { name: '\uD83D\uDCA6 Irrigation / Water Flow (Aqua Pressure Droplets)' },
    timer:       { name: '\u23F3 Sleep / Timer Countdown (Tapering Sand Segments)' },
    tempo_beat:  { name: '\uD83C\uDFB5 Music / Beat FX Speed (Pulse Waveform Density)' }
  };


  const ROOM_PANEL_THEMES = {
    none: { name: 'Standard / Gallery Only' },
    kids_room: { name: '🧸 Children\'s Room (Playful Pastel & Starlight)' },
    corporate_office: { name: '🏢 Corporate Office (Crisp Slate & Architectural Grid)' },
    garage_workshop: { name: '🔧 Garage & Workshop (High-Vis Amber & Blueprint)' },
    outdoor_patio: { name: '🌿 Outdoor & Garden (Sunlit Terracotta & Botanical)' }
  };

  const FACIA_THEMES = {
    pure_white:      { name: 'Pure White Architectural',  bg: '#f1f5f9', glass: '#ffffff', bezel: '#cbd5e1', padFill: '#f8fafc', padStroke: '#cbd5e1', ink: '#0f172a', subInk: '#64748b', accent: '#0284c7', mono: false },
    matte_black:     { name: 'Matte Black Glass',         bg: '#0f1115', glass: '#171a21', bezel: '#2d3340', padFill: '#212631', padStroke: '#384152', ink: '#f8fafc', subInk: '#94a3b8', accent: '#38bdf8', mono: false },
    ink_bw:          { name: 'Crisp B&W Stencil (Print)', bg: '#ffffff', glass: '#ffffff', bezel: '#0f172a', padFill: '#ffffff', padStroke: '#0f172a', ink: '#000000', subInk: '#334155', accent: '#000000', mono: true },
    reverse_bw:      { name: 'White Ink on Black Vinyl',  bg: '#000000', glass: '#09090b', bezel: '#ffffff', padFill: '#121215', padStroke: '#d4d4d8', ink: '#ffffff', subInk: '#a1a1aa', accent: '#ffffff', mono: true },
    grayscale_slate: { name: 'Soft Grayscale Slate',      bg: '#e4e4e7', glass: '#f4f4f5', bezel: '#a1a1aa', padFill: '#ffffff', padStroke: '#a1a1aa', ink: '#18181b', subInk: '#52525b', accent: '#27272a', mono: true },
    warm_stone:      { name: 'Warm Travertine / Linen',   bg: '#e7e2d8', glass: '#f7f4ee', bezel: '#c7beae', padFill: '#efeae0', padStroke: '#c7beae', ink: '#292524', subInk: '#57534e', accent: '#b45309', mono: false },
    charcoal_brass:  { name: 'Charcoal & Brushed Brass',  bg: '#161618', glass: '#1e1e22', bezel: '#856a3f', padFill: '#26252b', padStroke: '#a18049', ink: '#fef3c7', subInk: '#d6c7a9', accent: '#eab308', mono: false }
  };

  function polarPt(cx, cy, r, deg) {
    const rad = ((deg - 90) * Math.PI) / 180;
    return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
  }

  function ringWedgePath(cx, cy, rIn, rOut, startDeg, endDeg) {
    const p1 = polarPt(cx, cy, rOut, endDeg), p2 = polarPt(cx, cy, rOut, startDeg);
    const p3 = polarPt(cx, cy, rIn, startDeg), p4 = polarPt(cx, cy, rIn, endDeg);
    const lg = endDeg - startDeg <= 180 ? '0' : '1';
    return `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)} A ${rOut.toFixed(2)} ${rOut.toFixed(2)} 0 ${lg} 0 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)} L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)} A ${rIn.toFixed(2)} ${rIn.toFixed(2)} 0 ${lg} 1 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)} Z`;
  }

  function escXml(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // Individual cut-sticker sheet builder for knobs, LCDs, rockers, physical buttons & handhelds
  function getCutStickerSheet(modelOrId) {
    const m = typeof modelOrId === 'string' ? (MODELS.find(x => x.id === modelOrId) || MODELS[0]) : (modelOrId || MODELS[0]);
    const dims = getPhysicalDims(m);
    const bp = getPanelBlueprint(m);
    const stickers = [];

    if (Array.isArray(bp.slots) && bp.slots.length > 0) {
      bp.slots.forEach((sl, idx) => {
        const wMm = sl.w ? Math.max(8, Math.round((sl.w / (bp.vw || 190)) * (dims.width_mm || 72) * 10) / 10) : 12;
        const hMm = sl.h ? Math.max(8, Math.round((sl.h / (bp.vh || 190)) * (dims.height_mm || 72) * 10) / 10) : wMm;
        stickers.push({
          key: sl.key || `stk_${idx + 1}`,
          label: sl.label || `Key ${idx + 1}`,
          shape: sl.type === 'circle' ? 'circle' : 'rect',
          width_mm: wMm,
          height_mm: hMm,
          action: sl.act || 'button_press',
          zone: sl.zone != null ? sl.zone : null
        });
      });
    } else {
      const zCount = Math.min(8, Math.max(1, Number(m.zones || 4)));
      stickers.push({ key: 'stk_on', label: 'ON', shape: 'rect', width_mm: 14, height_mm: 10, action: 'on', zone: null });
      stickers.push({ key: 'stk_off', label: 'OFF', shape: 'rect', width_mm: 14, height_mm: 10, action: 'off', zone: null });
      for (let z = 1; z <= zCount; z++) {
        stickers.push({ key: `stk_z${z}`, label: `Z${z}`, shape: 'rect', width_mm: 12, height_mm: 10, action: 'zone', zone: z });
      }
    }

    return {
      model_id: m.id,
      model_name: m.name || m.id,
      layout: m.layout || 'standard',
      fit_mode: getStencilFitMode(m),
      base_dims_mm: { width_mm: dims.width_mm, height_mm: dims.height_mm },
      sticker_count: stickers.length,
      stickers
    };
  }

  function renderCutStickerSheetSvg(modelOrId, opts) {
    const o = opts || {};
    const sheet = getCutStickerSheet(modelOrId);
    const cols = 4;
    const cellW = 54;
    const cellH = 44;
    const padX = 14;
    const padY = 34;
    const rows = Math.max(1, Math.ceil(sheet.stickers.length / cols));
    const vw = padX * 2 + cols * cellW;
    const vh = padY + rows * cellH + 28;

    let itemsSvg = '';
    sheet.stickers.forEach((stk, i) => {
      const r = Math.floor(i / cols);
      const c = i % cols;
      const cx = padX + c * cellW + cellW / 2;
      const cy = padY + r * cellH + cellH / 2 - 4;
      const sw = Math.min(40, Math.max(18, stk.width_mm * 1.4));
      const sh = Math.min(24, Math.max(14, stk.height_mm * 1.4));
      if (stk.shape === 'circle') {
        const rad = Math.min(sw, sh) / 2;
        itemsSvg += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${rad.toFixed(1)}" fill="#ffffff" stroke="#0f172a" stroke-width="1.2" stroke-dasharray="3,1.5"/>`;
      } else {
        itemsSvg += `<rect x="${(cx - sw / 2).toFixed(1)}" y="${(cy - sh / 2).toFixed(1)}" width="${sw.toFixed(1)}" height="${sh.toFixed(1)}" rx="3" fill="#ffffff" stroke="#0f172a" stroke-width="1.2" stroke-dasharray="3,1.5"/>`;
      }
      itemsSvg += `<text x="${cx.toFixed(1)}" y="${(cy + 2.5).toFixed(1)}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="7.5" font-weight="700" fill="#0f172a">${escXml(stk.label)}</text>`;
      itemsSvg += `<text x="${cx.toFixed(1)}" y="${(cy + sh / 2 + 9).toFixed(1)}" text-anchor="middle" font-family="monospace" font-size="5.5" fill="#475569">${stk.width_mm}x${stk.height_mm}mm</text>`;
    });

    const calY = vh - 20;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vw} ${vh}" width="${o.width || vw * 2}" height="${o.height || vh * 2}">
      <rect x="1" y="1" width="${vw - 2}" height="${vh - 2}" rx="6" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1"/>
      <text x="${padX}" y="17" font-family="Inter,system-ui,sans-serif" font-size="8.5" font-weight="800" fill="#0f172a">${escXml(sheet.model_name)} — Cut Stickers (${sheet.sticker_count})</text>
      ${itemsSvg}
      <rect x="${padX}" y="${calY}" width="12" height="12" fill="none" stroke="#0f172a" stroke-width="1"/>
      <text x="${padX + 16}" y="${calY + 8.5}" font-family="monospace" font-size="6" fill="#334155">10x10mm Scale Check (Print 100%)</text>
    </svg>`;
  }

  // Exact hardware stencil geometry for every capacitive flat panel layout!
  function getPanelBlueprint(model) {
    const m = typeof model === 'string' ? (MODELS.find(x => x.id === model) || MODELS[0]) : (model || MODELS[0]);
    if (m.layout === 'b8') {
      const slots = [
        { key: 'sat_bar', type: 'vbar', surf: 'sat_bar', act: 'saturation', x: 24, y: 42, w: 13, h: 86, label: 'SAT' },
        { key: 'hue_ring', type: 'ring', surf: 'hue_ring', act: 'hue', cx: 95, cy: 85, rIn: 30, rOut: 42, label: 'COLOR' },
        { key: 'center_w', type: 'circle', act: 'set_white', cx: 95, cy: 85, r: 14.5, label: 'W' },
        { key: 'bri_bar', type: 'vbar', surf: 'bri_bar', act: 'brightness', x: 152, y: 42, w: 13, h: 86, label: 'DIM' }
      ];
      [['btn_on','ON','on'],['btn_off','OFF','off'],['btn_sdn','S-','mode_speed_down'],['btn_m','M','mode'],['btn_sup','S+','mode_speed_up']].forEach(([k,l,a], i) => {
        slots.push({ key: k, type: 'rect', act: a, x: 21 + i * 30.5, y: 146, w: 26.5, h: 19, rx: 3.5, label: l });
      });
      const r1 = [['zone_0','All',0,'zone'],['zone_1','1',1,'zone'],['zone_2','2',2,'zone'],['zone_3','3',3,'zone'],['zone_4','4',4,'zone']];
      const r2 = [['btn_60s','60S',null,'night_mode','Delay'],['zone_5','5',5,'zone'],['zone_6','6',6,'zone'],['zone_7','7',7,'zone'],['zone_8','8',8,'zone']];
      [r1, r2].forEach((row, ri) => {
        row.forEach(([k, lbl, z, act, sub], ci) => {
          slots.push({ key: k, type: 'circle', act, zone: z, cx: 34 + ci * 30.5, cy: 185 + ri * 31.5, r: 12.6, label: lbl, sublabel: sub || '' });
        });
      });
      return { vw: 190, vh: 250, outer: { x: 4, y: 4, w: 182, h: 242, rx: 8 }, glass: { x: 9, y: 9, w: 172, h: 232, rx: 5 }, titleY: 24, slots };
    }

    if (m.layout === 'k0') {
      const isZone = Boolean(m.zonesMode);
      const slots = isZone
        ? [
            { key: 'zone_1', type: 'rect', act: 'zone', zone: 1, x: 14, y: 14, w: 82, h: 82, rx: 7, label: '1 ZONE' },
            { key: 'zone_2', type: 'rect', act: 'zone', zone: 2, x: 104, y: 14, w: 82, h: 82, rx: 7, label: '2 ZONE' },
            { key: 'zone_3', type: 'rect', act: 'zone', zone: 3, x: 14, y: 104, w: 82, h: 82, rx: 7, label: '3 ZONE' },
            { key: 'zone_4', type: 'rect', act: 'zone', zone: 4, x: 104, y: 104, w: 82, h: 82, rx: 7, label: '4 ZONE' },
            { key: 'knob_center', type: 'circle', act: 'on', cx: 100, cy: 100, r: 44, cutout: true, stencilPrintable: false, label: 'KNOB CUTOUT' }
          ]
        : [
            { key: 'scene_1', type: 'rect', act: 'scene_1', scene: 1, x: 14, y: 14, w: 82, h: 82, rx: 7, label: '1 SCENE' },
            { key: 'scene_2', type: 'rect', act: 'scene_2', scene: 2, x: 104, y: 14, w: 82, h: 82, rx: 7, label: '2 SCENE' },
            { key: 'scene_3', type: 'rect', act: 'scene_3', scene: 3, x: 14, y: 104, w: 82, h: 82, rx: 7, label: '3 SCENE' },
            { key: 'scene_4', type: 'rect', act: 'scene_4', scene: 4, x: 104, y: 104, w: 82, h: 82, rx: 7, label: '4 SCENE' },
            { key: 'knob_center', type: 'circle', act: 'on', cx: 100, cy: 100, r: 44, cutout: true, stencilPrintable: false, label: 'KNOB CUTOUT' }
          ];
      return { vw: 200, vh: 200, outer: { x: 8, y: 8, w: 184, h: 184, rx: 12 }, glass: { x: 12, y: 12, w: 176, h: 176, rx: 8 }, titleY: 22, slots };
    }

    if (m.layout === 'b0') {
      const slots = [
        { key: 'sat_bar', type: 'vbar', surf: 'sat_bar', act: 'saturation', x: 28, y: 43, w: 15, h: 80, label: 'CCT' },
        { key: 'hue_ring', type: 'ring', surf: 'hue_ring', act: 'hue', cx: 105, cy: 83, rIn: 19.5, rOut: 41, label: 'COLOR' },
        { key: 'center_w', type: 'circle', act: 'set_white', cx: 105, cy: 83, r: 14, label: 'W' },
        { key: 'bri_bar', type: 'vbar', surf: 'bri_bar', act: 'brightness', x: 167, y: 43, w: 15, h: 80, label: 'DIM' },
        { key: 'btn_on',  type: 'rect', act: 'on',  x: 26,  y: 137, w: 35, h: 21, rx: 4, label: 'ON' },
        { key: 'btn_r',   type: 'rect', act: 'hue', val: 0,   x: 68,  y: 137, w: 35, h: 21, rx: 4, label: 'R' },
        { key: 'btn_g',   type: 'rect', act: 'hue', val: 120, x: 110, y: 137, w: 35, h: 21, rx: 4, label: 'G' },
        { key: 'btn_b',   type: 'rect', act: 'hue', val: 240, x: 152, y: 137, w: 35, h: 21, rx: 4, label: 'B' },
        { key: 'btn_off', type: 'rect', act: 'off', x: 26,  y: 164, w: 35, h: 21, rx: 4, label: 'OFF' },
        { key: 'btn_m',   type: 'rect', act: 'mode', x: 68, y: 164, w: 35, h: 21, rx: 4, label: 'M' },
        { key: 'btn_sdn', type: 'rect', act: 'mode_speed_down', x: 110, y: 164, w: 35, h: 21, rx: 4, label: 'S-', sublabel: '60s' },
        { key: 'btn_sup', type: 'rect', act: 'mode_speed_up',   x: 152, y: 164, w: 35, h: 21, rx: 4, label: 'S+', sublabel: '10m' }
      ];
      return { vw: 210, vh: 210, outer: { x: 6, y: 6, w: 198, h: 198, rx: 11 }, glass: { x: 11, y: 11, w: 188, h: 188, rx: 8 }, titleY: 27, slots };
    }

    if (m.layout === 'b_strip') {
      const slots = [];
      if (m.kind === 'b1') {
        slots.push({ key: 'bri_bar', type: 'hbar', surf: 'bri_bar', act: 'brightness', x: 26, y: 52, w: 158, h: 20, label: 'DIMMER' });
      } else if (m.kind === 'b2') {
        slots.push({ key: 'cct_bar', type: 'hbar', surf: 'cct_bar', act: 'kelvin', x: 26, y: 40, w: 158, h: 18, label: 'CCT' });
        slots.push({ key: 'bri_bar', type: 'hbar', surf: 'bri_bar', act: 'brightness', x: 26, y: 68, w: 158, h: 18, label: 'DIM' });
      } else if (m.kind === 'b3') {
        slots.push({ key: 'cct_bar', type: 'hbar', surf: 'cct_bar', act: 'kelvin', x: 26, y: 40, w: 158, h: 18, label: 'CCT' });
        slots.push({ key: 'bri_bar', type: 'hbar', surf: 'bri_bar', act: 'brightness', x: 26, y: 68, w: 158, h: 18, label: 'DIM' });
      } else {
        // B4 / T4
        slots.push({ key: 'hue_ring', type: 'hbar', surf: 'hue_ring', act: 'hue', x: 26, y: 39, w: 158, h: 18, label: 'COLOR' });
        slots.push({ key: 'cct_bar',  type: 'hbar', surf: 'cct_bar',  act: 'kelvin', x: 26, y: 66, w: 75, h: 18, label: 'CCT' });
        slots.push({ key: 'bri_bar',  type: 'hbar', surf: 'bri_bar',  act: 'brightness', x: 109, y: 66, w: 75, h: 18, label: 'DIM' });
      }
      if (m.kind === 'b1' || m.kind === 'b2') {
        slots.push({ key: 'btn_on',  type: 'rect', act: 'on', x: 26, y: 98, w: 46, h: 24, rx: 4, label: 'ON' });
        slots.push({ key: 'btn_60s', type: 'rect', act: 'night_mode', x: 82, y: 98, w: 46, h: 24, rx: 4, label: '60S', sublabel: 'Delay' });
        slots.push({ key: 'btn_off', type: 'rect', act: 'off', x: 138, y: 98, w: 46, h: 24, rx: 4, label: 'OFF' });
        for (let z = 1; z <= 4; z++) {
          slots.push({ key: `zone_${z}`, type: 'rocker', act: 'zone', zone: z, x: 26 + (z - 1) * 43, y: 134, w: 29, h: 52, rx: 6, label: `${z}` });
        }
      } else {
        [['btn_w','White','set_white'],['btn_m','Mode','mode'],['btn_sdn','Spd-','mode_speed_down'],['btn_sup','Spd+','mode_speed_up']].forEach(([k,l,a], i) => {
          slots.push({ key: k, type: 'rect', act: a, x: 26 + i * 41, y: 98, w: 35, h: 21, rx: 4, label: l });
        });
        [['zone_0','All',0],['zone_1','1',1],['zone_2','2',2],['zone_3','3',3],['zone_4','4',4]].forEach(([k,l,z], i) => {
          slots.push({ key: k, type: 'rocker', act: 'zone', zone: z, x: 26 + i * 33.5, y: 132, w: 24, h: 54, rx: 5, label: l });
        });
      }
      return { vw: 210, vh: 210, outer: { x: 6, y: 6, w: 198, h: 198, rx: 11 }, glass: { x: 11, y: 11, w: 188, h: 188, rx: 8 }, titleY: 27, slots };
    }

    if (m.layout === 'u_panel') {
      const slots = [];
      if (m.kind === 'u1') {
        slots.push({ key: 'bri_bar', type: 'hbar', surf: 'bri_bar', act: 'brightness', x: 24, y: 56, w: 122, h: 20, label: 'DIM' });
      } else if (m.kind === 'u2') {
        slots.push({ key: 'cct_bar', type: 'hbar', surf: 'cct_bar', act: 'kelvin', x: 24, y: 40, w: 122, h: 18, label: 'CCT' });
        slots.push({ key: 'bri_bar', type: 'hbar', surf: 'bri_bar', act: 'brightness', x: 24, y: 68, w: 122, h: 18, label: 'DIM' });
      } else {
        slots.push({ key: 'hue_ring', type: 'hbar', surf: 'hue_ring', act: 'hue', x: 24, y: 40, w: 122, h: 18, label: 'COLOR' });
        slots.push({ key: 'bri_bar',  type: 'hbar', surf: 'bri_bar',  act: 'brightness', x: 24, y: 68, w: 122, h: 18, label: 'DIM' });
      }
      const mid = m.kind === 'u3' ? ['btn_w','W','set_white'] : ['btn_60s','60S','night_mode'];
      const r2 = m.kind === 'u3' ? [['btn_sdn','S-','mode_speed_down'],['btn_m','M','mode'],['btn_sup','S+','mode_speed_up']] : [['btn_s1','S1','mode'],['btn_s2','S2','mode'],['btn_s3','S3','mode']];
      slots.push({ key: 'btn_on', type: 'rect', act: 'on', x: 24, y: 100, w: 34, h: 22, rx: 4, label: 'ON' });
      slots.push({ key: mid[0],   type: 'rect', act: mid[2], x: 68, y: 100, w: 34, h: 22, rx: 4, label: mid[1] });
      slots.push({ key: 'btn_off',type: 'rect', act: 'off', x: 112, y: 100, w: 34, h: 22, rx: 4, label: 'OFF' });
      r2.forEach(([k,l,a], i) => slots.push({ key: k, type: 'rect', act: a, x: 24 + i * 44, y: 130, w: 34, h: 22, rx: 4, label: l }));
      for (let z = 1; z <= 3; z++) slots.push({ key: `zone_${z}`, type: 'rocker', act: 'zone', zone: z, x: 24 + (z - 1) * 44, y: 162, w: 34, h: 54, rx: 6, label: `${z}` });
      return { vw: 170, vh: 240, outer: { x: 8, y: 6, w: 154, h: 228, rx: 10 }, glass: { x: 13, y: 11, w: 144, h: 218, rx: 7 }, titleY: 26, slots };
    }

    if (m.layout === 'm4') {
      const slots = [
        { key: 'hue_ring', type: 'hbar', surf: 'hue_ring', act: 'hue', x: 20, y: 36, w: 196, h: 17, label: 'COLOR' },
        { key: 'cct_bar',  type: 'hbar', surf: 'cct_bar',  act: 'kelvin', x: 20, y: 61, w: 92, h: 18, label: 'CCT' },
        { key: 'bri_bar',  type: 'hbar', surf: 'bri_bar',  act: 'brightness', x: 124, y: 61, w: 92, h: 18, label: 'DIM' },
        { key: 'zone_0',   type: 'rocker', act: 'zone', zone: 0, x: 20, y: 94, w: 24, h: 72, rx: 4, label: 'All' }
      ];
      for (let z = 1; z <= 4; z++) slots.push({ key: `zone_${z}`, type: 'rocker', act: 'zone', zone: z, x: 20 + z * 29, y: 94, w: 24, h: 72, rx: 4, label: `${z}` });
      slots.push({ key: 'btn_w',   type: 'rect', act: 'set_white', x: 165, y: 94, w: 23, h: 34, rx: 4, label: 'W' });
      slots.push({ key: 'btn_m',   type: 'rect', act: 'mode',      x: 165, y: 132, w: 23, h: 34, rx: 4, label: 'M' });
      slots.push({ key: 'btn_sup', type: 'rect', act: 'mode_speed_up',   x: 193, y: 94, w: 23, h: 34, rx: 4, label: 'S+' });
      slots.push({ key: 'btn_sdn', type: 'rect', act: 'mode_speed_down', x: 193, y: 132, w: 23, h: 34, rx: 4, label: 'S-' });
      return { vw: 236, vh: 184, outer: { x: 6, y: 6, w: 224, h: 172, rx: 10 }, glass: { x: 11, y: 11, w: 214, h: 162, rx: 7 }, titleY: 25, slots };
    }

    if (m.layout === 'k_display') {
      const isK6 = m.kind === 'k6';
      const slots = [];
      if (isK6) {
        slots.push({ key: 'hue_ring', type: 'ring', surf: 'hue_ring', act: 'hue', cx: 95, cy: 95, rIn: 65, rOut: 81, label: 'COLOR' });
      }
      // Inner buttons positioned cleanly inside rIn=65 and clear of center LED cutout (y=56..74)
      slots.push(
        { key: 'btn_on',  type: 'circle', act: 'on',          cx: 95,  cy: 103, r: 12.2, label: 'PWR', sublabel: 'Hold Off' },
        { key: 'btn_bri', type: 'circle', act: 'brightness',  cx: 62,  cy: 56,  r: 11.0, label: 'BRI' },
        { key: 'btn_cct', type: 'circle', act: 'kelvin',      cx: 128, cy: 56,  r: 11.0, label: 'CCT' },
        { key: 'btn_pal', type: 'circle', act: 'set_white',   cx: 49,  cy: 95,  r: 11.0, label: isK6 ? 'RGB/W' : 'Z1' },
        { key: 'btn_sat', type: 'circle', act: 'saturation',  cx: 141, cy: 95,  r: 11.0, label: isK6 ? 'SAT' : 'Z4' },
        { key: 'btn_m',   type: 'circle', act: 'mode',        cx: 65,  cy: 133, r: 11.0, label: isK6 ? 'MODE' : 'Z2' },
        { key: 'btn_dly', type: 'circle', act: 'night_mode',  cx: 125, cy: 133, r: 11.0, label: isK6 ? 'DELAY' : 'Z3' }
      );
      return {
        vw: 190, vh: 190,
        outer: { x: 10, y: 10, w: 170, h: 170, rx: 85 },
        glass: { x: 14, y: 14, w: 162, h: 162, rx: 81 },
        cutout: { x: 75, y: 57, w: 40, h: 18, rx: 4.5, text: '100%' },
        titleY: 169,
        slots
      };
    }

    if (m.layout === 's_puck') {
      const isRgb = m.kind === 's2';
      const slots = [
        isRgb
          ? { key: 'hue_ring', type: 'ring', surf: 'hue_ring', act: 'hue', cx: 95, cy: 95, rIn: 54, rOut: 78, label: 'COLOR' }
          : { key: 'cct_bar',  type: 'ring', surf: 'cct_bar',  act: 'kelvin', cx: 95, cy: 95, rIn: 54, rOut: 78, label: 'CCT' },
        { key: 'btn_on',  type: 'circle', act: 'on',         cx: 95, cy: 74,  r: 15, label: 'ON' },
        { key: 'btn_off', type: 'circle', act: 'off',        cx: 95, cy: 116, r: 15, label: 'OFF' },
        { key: 'btn_sdn', type: 'circle', act: 'brightness', cx: 63, cy: 95,  r: 12, label: 'DIM-' },
        { key: 'btn_sup', type: 'circle', act: 'mode',       cx: 127, cy: 95, r: 12, label: isRgb ? 'MODE' : 'DIM+' }
      ];
      return {
        vw: 190, vh: 190,
        outer: { x: 11, y: 11, w: 168, h: 168, rx: 84 },
        glass: { x: 16, y: 16, w: 158, h: 158, rx: 79 },
        titleY: 42,
        slots
      };
    }

    if (m.layout === 'fut087') {
      const slots = [
        { key: 'bri_bar', type: 'ring', surf: 'bri_bar', act: 'brightness', cx: 95, cy: 95, rIn: 48, rOut: 76, label: 'DIMMER' },
        { key: 'btn_on',  type: 'circle', act: 'on', cx: 95, cy: 95, r: 28, label: 'ON / OFF', sublabel: 'Hold Night' }
      ];
      return {
        vw: 190, vh: 190,
        outer: { x: 11, y: 11, w: 168, h: 168, rx: 84 },
        glass: { x: 17, y: 17, w: 156, h: 156, rx: 78 },
        titleY: 36,
        slots
      };
    }

    if (m.layout === 'fut089' || m.layout === 'fut089s') {
      const isSix = m.layout === 'fut089s' || Boolean(m.sixZone);
      const slots = [
        { key: 'hue_ring', type: 'ring', surf: 'hue_ring', act: 'hue', cx: 62, cy: 50, rIn: 16, rOut: 33, label: 'COLOR' },
        { key: 'cct_bar',  type: 'hbar', surf: 'cct_bar', act: 'kelvin',     x: 22, y: 95,  w: 80, h: 10, label: 'CCT / SAT' },
        { key: 'bri_bar',  type: 'hbar', surf: 'bri_bar', act: 'brightness', x: 22, y: 115, w: 80, h: 10, label: 'BRIGHTNESS' },
        { key: 'btn_on',   type: 'rect', act: 'on',              x: 22, y: 136, w: 24, h: 15, rx: 2.5, label: 'ON' },
        { key: 'btn_w',    type: 'rect', act: 'set_white',       x: 50, y: 136, w: 24, h: 15, rx: 2.5, label: 'W' },
        { key: 'btn_off',  type: 'rect', act: 'off',             x: 78, y: 136, w: 24, h: 15, rx: 2.5, label: 'OFF' },
        { key: 'btn_sdn',  type: 'rect', act: 'mode_speed_down', x: 22, y: 154, w: 24, h: 15, rx: 2.5, label: 'S-' },
        { key: 'btn_m',    type: 'rect', act: 'mode',            x: 50, y: 154, w: 24, h: 15, rx: 2.5, label: 'M' },
        { key: 'btn_sup',  type: 'rect', act: 'mode_speed_up',   x: 78, y: 154, w: 24, h: 15, rx: 2.5, label: 'S+' }
      ];
      const maxPairs = isSix ? 3 : 4;
      for (let r = 0; r < maxPairs; r++) {
        const zL = r * 2 + 1, zR = r * 2 + 2;
        slots.push({ key: `zone_${zL}`, type: 'rocker', act: 'zone', zone: zL, x: 22, y: 178 + r * 17, w: 38, h: 14, rx: 2.5, label: `${zL}` });
        slots.push({ key: `zone_${zR}`, type: 'rocker', act: 'zone', zone: zR, x: 64, y: 178 + r * 17, w: 38, h: 14, rx: 2.5, label: `${zR}` });
      }
      if (isSix) {
        slots.push({ key: 'scene_1', type: 'rect', act: 'scene_1', x: 22, y: 229, w: 19, h: 14, rx: 2.5, label: 'S1' });
        slots.push({ key: 'scene_2', type: 'rect', act: 'scene_2', x: 41, y: 229, w: 19, h: 14, rx: 2.5, label: 'S2' });
        slots.push({ key: 'scene_3', type: 'rect', act: 'scene_3', x: 64, y: 229, w: 19, h: 14, rx: 2.5, label: 'S3' });
        slots.push({ key: 'scene_4', type: 'rect', act: 'scene_4', x: 83, y: 229, w: 19, h: 14, rx: 2.5, label: 'S4' });
      }
      return { vw: 124, vh: 288, outer: { x: 12, y: 4, w: 100, h: 280, rx: 15 }, glass: { x: 15, y: 7, w: 94, h: 274, rx: 13 }, titleY: 16, slots };
    }

    if (m.layout === 'fut092' || m.layout === 'c_wheel' || m.layout === 'c_slot') {
      const slots = [
        { key: 'btn_on',   type: 'rect', act: 'on',  x: 24, y: 26, w: 46, h: 20, rx: 10, label: 'ALL ON' },
        { key: 'btn_off',  type: 'rect', act: 'off', x: 90, y: 26, w: 46, h: 20, rx: 10, label: 'ALL OFF' },
        m.layout === 'c_slot'
          ? { key: 'hue_ring', type: 'hbar', surf: 'hue_ring', act: 'hue', x: 24, y: 64, w: 112, h: 22, label: 'COLOR' }
          : { key: 'hue_ring', type: 'ring', surf: 'hue_ring', act: 'hue', cx: 80, cy: 88, rIn: 19, rOut: 38, label: 'COLOR' },
        { key: 'bri_bar',  type: 'hbar', surf: 'bri_bar', act: 'brightness', x: 24, y: 136, w: 112, h: 16, label: 'BRIGHTNESS' },
        { key: 'cct_bar',  type: 'hbar', surf: 'cct_bar', act: 'kelvin',     x: 24, y: 158, w: 112, h: 16, label: 'CCT / SAT' },
        { key: 'btn_w',    type: 'rect', act: 'set_white',       x: 24, y: 182, w: 34, h: 19, rx: 4, label: 'W' },
        { key: 'btn_m',    type: 'rect', act: 'mode',            x: 63, y: 182, w: 34, h: 19, rx: 4, label: 'M' },
        { key: 'btn_sup',  type: 'rect', act: 'mode_speed_up',   x: 102, y: 182, w: 34, h: 19, rx: 4, label: 'S+' }
      ];
      for (let z = 1; z <= (m.zones || 4); z++) {
        slots.push({ key: `zone_${z}`, type: 'rocker', act: 'zone', zone: z, x: 24 + (z - 1) * 29, y: 210, w: 25, h: 52, rx: 5, label: `${z}` });
      }
      return { vw: 160, vh: 280, outer: { x: 10, y: 6, w: 140, h: 268, rx: 22 }, glass: { x: 14, y: 10, w: 132, h: 260, rx: 19 }, titleY: 19, slots };
    }

    // B5 4-bar panel
    const slots = [];
    for (let z = 1; z <= 4; z++) {
      const x = 26 + (z - 1) * 33;
      slots.push({ key: `bri_z${z}`, type: 'vbar', act: 'brightness', zone: z, x, y: 42, w: 24, h: 84, label: `Z${z}` });
      slots.push({ key: `zone_${z}`, type: 'rocker', act: 'zone', zone: z, x, y: 134, w: 24, h: 52, rx: 5, label: `${z}` });
    }
    ['S1','S2','S3','S4'].forEach((s, i) => slots.push({ key: `scene_${i+1}`, type: 'rect', act: `scene_${i+1}`, x: 160, y: 42 + i * 31, w: 28, h: 20, rx: 4, label: s }));
    slots.push({ key: 'btn_60s', type: 'rect', act: 'btn_60s', x: 160, y: 166, w: 28, h: 20, rx: 4, label: '60S' });
    return { vw: 210, vh: 210, outer: { x: 6, y: 6, w: 198, h: 198, rx: 11 }, glass: { x: 11, y: 11, w: 188, h: 188, rx: 8 }, titleY: 27, slots };
  }

  // Render exact coordinate-driven Capacitive Stencil & Custom Facia SVG!
  function renderCapacitiveStencilSvg(modelOrId, opts) {
    const o = opts || {};
    const m = typeof modelOrId === 'string' ? (MODELS.find(x => x.id === modelOrId) || MODELS[0]) : (modelOrId || MODELS[0]);
    const bp = getPanelBlueprint(m);
    const sc = o.size === 'thumb' ? 0.45 : 1;
    const facia = o.facia || {};
    const preset = FACIA_THEMES[facia.theme] || (m.finish === 'black' ? FACIA_THEMES.matte_black : FACIA_THEMES.pure_white);
    const col = Object.assign({}, preset, facia.colors || {});
    const isMono = Boolean(facia.monochrome !== undefined ? facia.monochrome : col.mono);
    const pads = facia.pads || {};
    const defStyle = facia.defaultPadStyle || 'keycap';
    const selKey = o.selectedPadKey || null;
    const showStencilSlots = Boolean(o.editorMode && (facia.showUnusedSlots !== false));
    const tz = o.touchZones || {};
    const u = m.id.replace(/[^a-zA-Z0-9]/g, '') + '_' + (o.uid || 'st');

    let defs = sharedDefs(u).replace("</defs>", "") + `
      <linearGradient id="st_rgb_${u}" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#ef4444"/><stop offset="20%" stop-color="#eab308"/><stop offset="40%" stop-color="#22c55e"/>
        <stop offset="60%" stop-color="#06b6d4"/><stop offset="80%" stop-color="#3b82f6"/><stop offset="100%" stop-color="#ec4899"/>
      </linearGradient>
      <linearGradient id="st_cct_${u}" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#f59e0b"/><stop offset="50%" stop-color="#fef9c3"/><stop offset="100%" stop-color="#38bdf8"/>
      </linearGradient>
      <linearGradient id="st_cct_v_${u}" x1="0" y1="1" x2="0" y2="0">
        <stop offset="0%" stop-color="#f59e0b"/><stop offset="50%" stop-color="#fef9c3"/><stop offset="100%" stop-color="#38bdf8"/>
      </linearGradient>
      <linearGradient id="st_bri_v_${u}" x1="0" y1="1" x2="0" y2="0">
        <stop offset="0%" stop-color="#1e293b"/><stop offset="100%" stop-color="#0ea5e9"/>
      </linearGradient>
      <linearGradient id="st_bri_h_${u}" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#334155"/><stop offset="100%" stop-color="#0ea5e9"/>
      </linearGradient>`;
    if (facia.bgPattern === 'grid') {
      defs += `<pattern id="pat_${u}" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M 10 0 L 0 0 0 10" fill="none" stroke="${col.padStroke}" stroke-width="0.3" opacity="0.35"/></pattern>`;
    } else if (facia.bgPattern === 'brushed') {
      defs += `<pattern id="pat_${u}" width="8" height="3" patternUnits="userSpaceOnUse"><line x1="0" y1="1" x2="8" y2="1" stroke="${col.padStroke}" stroke-width="0.35" opacity="0.3"/></pattern>`;
    }
    const lumCfg = facia.luminous || {};
    const darkPreview = Boolean(o.luminousPreview && !o.stencilMode);
    const LUM_PALETTES = {
      green: { ink: '#4ade80', core: '#ecfdf5' },
      cyan:  { ink: '#38bdf8', core: '#e0f2fe' },
      amber: { ink: '#fbbf24', core: '#fef3c7' }
    };
    const lumColorKey = LUM_PALETTES[String(lumCfg.color || 'green').toLowerCase()] ? String(lumCfg.color || 'green').toLowerCase() : 'green';
    const lumIntensity = Math.max(0.4, Math.min(1.5, Number(lumCfg.intensity ?? 1.0) || 1.0));
    const LUM_INK = LUM_PALETTES[lumColorKey].ink;      // Configurable phosphor emission
    const LUM_CORE = LUM_PALETTES[lumColorKey].core;    // Bright phosphor core
    const DIM_NIGHT_INK = '#334155'; // Unlit ink in dark room
    const glowLayers = Object.assign({
      iconsLabels: lumCfg.slots !== undefined ? Boolean(lumCfg.slots) : true,
      outlines: lumCfg.slots !== undefined ? Boolean(lumCfg.slots) : true,
      slidersWheel: lumCfg.slots !== undefined ? Boolean(lumCfg.slots) : true,
      titleFrame: (lumCfg.border !== undefined || lumCfg.header !== undefined) ? Boolean(lumCfg.border || lumCfg.header) : true,
      artContours: false
    }, lumCfg.glowLayers || {});
    const anyLum = Boolean(darkPreview || lumCfg.enabled || lumCfg.border || lumCfg.header || lumCfg.slots || Object.values(pads).some(p => p && (p.luminous || p.glowMode === 'spotlight')));
    if (anyLum) {
      const blur1 = ((darkPreview ? 3.4 : 1.9) * lumIntensity).toFixed(2);
      const blur2 = ((darkPreview ? 1.3 : 0.7) * lumIntensity).toFixed(2);
      const blurHi1 = (Number(blur1) * 1.45).toFixed(2);
      const blurHi2 = (Number(blur2) * 1.45).toFixed(2);
      defs += `<filter id="glow_${u}" x="-45%" y="-45%" width="190%" height="190%">
        <feGaussianBlur stdDeviation="${blur1}" result="blur1"/>
        <feGaussianBlur stdDeviation="${blur2}" result="blur2"/>
        <feMerge><feMergeNode in="blur1"/><feMergeNode in="blur2"/><feMergeNode in="SourceGraphic"/></feMerge>
      </filter>`;
      defs += `<filter id="glow_hi_${u}" x="-55%" y="-55%" width="210%" height="210%">
        <feGaussianBlur stdDeviation="${blurHi1}" result="hb1"/>
        <feGaussianBlur stdDeviation="${blurHi2}" result="hb2"/>
        <feMerge><feMergeNode in="hb1"/><feMergeNode in="hb2"/><feMergeNode in="hb1"/><feMergeNode in="SourceGraphic"/></feMerge>
      </filter>`;
    }
    defs += `</defs>`;

    const getPadGlowState = (cfg, isSliderOrWheel) => {
      const gm = (cfg && cfg.glowMode) || 'standard';
      if (gm === 'stealth') return { active: false, strokeLum: false, iconLum: false, filter: '', boosted: false };
      if (gm === 'spotlight') return { active: true, strokeLum: true, iconLum: true, filter: ` filter="url(#glow_hi_${u})"`, boosted: true };
      const baseOn = Boolean((lumCfg.enabled && (isSliderOrWheel ? glowLayers.slidersWheel : (glowLayers.iconsLabels || glowLayers.outlines))) || (cfg && cfg.luminous));
      const strokeOn = Boolean(lumCfg.enabled ? (isSliderOrWheel ? glowLayers.slidersWheel : glowLayers.outlines) : (cfg && cfg.luminous));
      const iconOn = Boolean(lumCfg.enabled ? (isSliderOrWheel ? (glowLayers.slidersWheel || glowLayers.iconsLabels) : glowLayers.iconsLabels) : (cfg && cfg.luminous));
      return {
        active: baseOn,
        strokeLum: strokeOn,
        iconLum: iconOn,
        filter: (baseOn && darkPreview) ? ` filter="url(#glow_${u})"` : (strokeOn ? ` filter="url(#glow_${u})"` : ''),
        boosted: false
      };
    };
    const isSlotLum = (cfg, isSliderOrWheel) => getPadGlowState(cfg, isSliderOrWheel).active;
    const isBdrLum = Boolean(lumCfg.enabled && (lumCfg.glowLayers ? glowLayers.titleFrame : lumCfg.border));
    const isHdrLum = Boolean(lumCfg.enabled && (lumCfg.glowLayers ? glowLayers.titleFrame : lumCfg.header));

    const bgCol = darkPreview ? '#070b14' : (facia.bgColor || col.bg);
    const glassCol = darkPreview ? '#0b1220' : (facia.bgColor || col.glass);
    const bdrCol = darkPreview ? (isBdrLum ? LUM_INK : '#1e293b') : (facia.boundaryColor || col.padStroke || col.bezel);
    const borderGlow = isBdrLum ? ` filter="url(#glow_${u})"` : '';

    // Helper: draw configurable slider track (pitch + end arrows: 'chevron' | 'triangle' | 'ticks' | 'dots' | 'none')
    // Wordless Graphical Slider Overlays (14 functional metaphors for both curved ring slices & straight bar segments!)
    function renderSliderGraphicOverlay(gOpts) {
      const kind = gOpts.graphic || 'none';
      if (!kind || kind === 'none' || !SLIDER_GRAPHICS[kind] || darkPreview) return '';
      const inv = Number(gOpts.sMin ?? 0) > Number(gOpts.sMax ?? 100);
      const uidG = gOpts.uid;
      const stopsMap = {
        brightness:  ['#1e293b', '#475569', '#38bdf8', '#bae6fd', '#fef08a'],
        cct:         ['#f59e0b', '#fbbf24', '#fef9c3', '#bae6fd', '#38bdf8'],
        hue:         ['#ef4444', '#eab308', '#22c55e', '#06b6d4', '#3b82f6', '#ec4899'],
        saturation:  ['#ffffff', '#f8fafc', '#fbcfe8', '#f43f5e', '#4338ca'],
        temperature: ['#0284c7', '#38bdf8', '#10b981', '#f59e0b', '#ef4444'],
        speed:       ['#0f172a', '#0369a1', '#0ea5e9', '#22d3ee', '#67e8f9'],
        height:      ['#334155', '#475569', '#64748b', '#94a3b8', '#e2e8f0'],
        volume:      ['#064e3b', '#059669', '#10b981', '#eab308', '#ef4444'],
        angle:       ['#1e293b', '#334155', '#0284c7', '#38bdf8', '#7dd3fc'],
        beam_pool:   ['#1e1b4b', '#312e81', '#6366f1', '#fde047', '#fef9c3'],
        water_flow:  ['#0c4a6e', '#0369a1', '#0284c7', '#06b6d4', '#67e8f9'],
        timer:       ['#78350f', '#b45309', '#d97706', '#f59e0b', '#fef3c7'],
        tempo_beat:  ['#3b0764', '#7e22ce', '#4338ca', '#ec4899', '#22d3ee']
      };
      const baseCols = (stopsMap[kind] || stopsMap.brightness).slice();
      if (inv) baseCols.reverse();

      const lerpHex = (c1, c2, t) => {
        const p = (h) => [parseInt(h.slice(1,3),16), parseInt(h.slice(3,5),16), parseInt(h.slice(5,7),16)];
        const a = p(c1), b = p(c2);
        return `rgb(${Math.round(a[0]+(b[0]-a[0])*t)},${Math.round(a[1]+(b[1]-a[1])*t)},${Math.round(a[2]+(b[2]-a[2])*t)})`;
      };
      const sampleGrad = (uFrac) => {
        const f = Math.max(0, Math.min(1, uFrac)) * (baseCols.length - 1);
        const i0 = Math.floor(f), i1 = Math.min(baseCols.length - 1, i0 + 1);
        return lerpHex(baseCols[i0], baseCols[i1], f - i0);
      };

      // --- A) CURVED RING WEDGE OVERLAY ---
      if (gOpts.shape === 'wedge') {
        const { cx, cy, rIn, rOut, sDeg, eDeg } = gOpts;
        const span = Math.max(8, eDeg - sDeg);
        const steps = Math.max(10, Math.min(24, Math.round(span / 4)));
        const clipId = `sgclip_${uidG}`;
        let out = `<defs><clipPath id="${clipId}"><path d="${ringWedgePath(cx, cy, rIn + 0.5, rOut - 0.5, sDeg, eDeg)}"/></clipPath></defs>`;
        out += `<g clip-path="url(#${clipId})" pointer-events="none">`;
        // Smooth multi-band angular colour wash across the slice
        for (let k = 0; k < steps; k++) {
          const a0 = sDeg + (k / steps) * span;
          const a1 = sDeg + ((k + 1.08) / steps) * span;
          out += `<path d="${ringWedgePath(cx, cy, rIn, rOut, a0, Math.min(eDeg, a1))}" fill="${sampleGrad(k / (steps - 1))}" opacity="0.76"/>`;
        }
        // Functional vector motifs along the arc!
        const nMarks = Math.max(5, Math.min(9, Math.round(span / 10)));
        const thick = rOut - rIn;
        for (let mIdx = 0; mIdx < nMarks; mIdx++) {
          const frac = (mIdx + 0.65) / (nMarks + 0.3);
          const prog = inv ? (1 - frac) : frac;
          const ang = sDeg + frac * span;
          if (kind === 'brightness' || kind === 'water_flow') {
            const pt = polarPt(cx, cy, rIn + thick * 0.24, ang);
            const rPip = 0.65 + prog * 1.35;
            out += `<circle cx="${pt.x.toFixed(2)}" cy="${pt.y.toFixed(2)}" r="${rPip.toFixed(2)}" fill="${kind === 'water_flow' ? '#e0f2fe' : '#ffffff'}" opacity="0.88"/>`;
          } else if (kind === 'speed' || kind === 'volume' || kind === 'timer') {
            const barH = Math.max(2.0, thick * (0.16 + prog * 0.42));
            const p1 = polarPt(cx, cy, rIn + 1.4, ang);
            const p2 = polarPt(cx, cy, rIn + 1.4 + barH, ang);
            out += `<line x1="${p1.x.toFixed(2)}" y1="${p1.y.toFixed(2)}" x2="${p2.x.toFixed(2)}" y2="${p2.y.toFixed(2)}" stroke="#ffffff" stroke-width="${(1.0 + prog * 1.1).toFixed(2)}" stroke-linecap="round" opacity="0.72"/>`;
          } else if (kind === 'height') {
            // Blind slat arcs stacked near outer/inner rim showing open vs closed density
            if (mIdx < 4) {
              const rSlat = rIn + 1.8 + mIdx * (thick * 0.16);
              const sp1 = polarPt(cx, cy, rSlat, sDeg + 3), sp2 = polarPt(cx, cy, rSlat, sDeg + span * 0.45);
              out += `<path d="M ${sp1.x.toFixed(2)} ${sp1.y.toFixed(2)} A ${rSlat.toFixed(2)} ${rSlat.toFixed(2)} 0 0 1 ${sp2.x.toFixed(2)} ${sp2.y.toFixed(2)}" fill="none" stroke="#ffffff" stroke-width="0.95" opacity="0.65"/>`;
            }
          } else if (kind === 'angle' || kind === 'temperature') {
            const isMaj = (mIdx % 2 === 0);
            const p1 = polarPt(cx, cy, rIn + 1.0, ang);
            const p2 = polarPt(cx, cy, rIn + (isMaj ? 4.4 : 2.6), ang);
            out += `<line x1="${p1.x.toFixed(2)}" y1="${p1.y.toFixed(2)}" x2="${p2.x.toFixed(2)}" y2="${p2.y.toFixed(2)}" stroke="#ffffff" stroke-width="${isMaj ? '1.2' : '0.85'}" opacity="0.82"/>`;
          } else if (kind === 'beam_pool') {
            const halfW = 1.0 + prog * (thick * 0.34);
            const midR = (rIn + rOut) / 2;
            const p1 = polarPt(cx, cy, midR - halfW, ang), p2 = polarPt(cx, cy, midR + halfW, ang);
            out += `<line x1="${p1.x.toFixed(2)}" y1="${p1.y.toFixed(2)}" x2="${p2.x.toFixed(2)}" y2="${p2.y.toFixed(2)}" stroke="#fef9c3" stroke-width="1.15" stroke-linecap="round" opacity="0.62"/>`;
          } else if (kind === 'tempo_beat') {
            const amp = (mIdx % 2 === 0 ? 1 : -1) * (1.2 + prog * (thick * 0.24));
            const pt = polarPt(cx, cy, (rIn + rOut) / 2 + amp, ang);
            out += `<circle cx="${pt.x.toFixed(2)}" cy="${pt.y.toFixed(2)}" r="1.15" fill="#fdf4ff" opacity="0.82"/>`;
          }
        }
        out += `</g>`;
        return out;
      }

      // --- B) RECTANGULAR BAR / LINEAR SEGMENT OVERLAY ---
      const { x, y, w, h, vert } = gOpts;
      const gradId = `sggrad_${uidG}`;
      const clipId = `sgclip_${uidG}`;
      // Vertical bars run bottom (min) -> top (max); horizontal bars run left (min) -> right (max)
      const gx1 = vert ? '0%' : '0%', gy1 = vert ? '100%' : '0%';
      const gx2 = vert ? '0%' : '100%', gy2 = vert ? '0%' : '0%';
      const stopsXml = baseCols.map((c, idx) => `<stop offset="${Math.round((idx / (baseCols.length - 1)) * 100)}%" stop-color="${c}"/>`).join('');
      let out = `<defs>
        <linearGradient id="${gradId}" x1="${gx1}" y1="${gy1}" x2="${gx2}" y2="${gy2}">${stopsXml}</linearGradient>
        <clipPath id="${clipId}"><rect x="${(x + 0.5).toFixed(2)}" y="${(y + 0.5).toFixed(2)}" width="${Math.max(1, w - 1).toFixed(2)}" height="${Math.max(1, h - 1).toFixed(2)}" rx="${Math.min(5, Math.min(w, h) / 2).toFixed(1)}"/></clipPath>
      </defs>`;
      out += `<g clip-path="url(#${clipId})" pointer-events="none">`;
      out += `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(2)}" fill="url(#${gradId})" opacity="0.78"/>`;

      const len = vert ? h : w;
      const cross = vert ? w : h;
      const nPips = Math.max(5, Math.min(10, Math.round(len / 9)));
      for (let k = 0; k < nPips; k++) {
        const frac = (k + 0.65) / (nPips + 0.3); // 0 = bottom/left, 1 = top/right
        const prog = inv ? (1 - frac) : frac;
        const posAlong = vert ? (y + h - frac * h) : (x + frac * w);
        if (kind === 'brightness' || kind === 'water_flow') {
          const rDot = 0.6 + prog * Math.min(1.6, cross * 0.14);
          const cxP = vert ? (x + 3.2) : posAlong;
          const cyP = vert ? posAlong : (y + 3.2);
          out += `<circle cx="${cxP.toFixed(2)}" cy="${cyP.toFixed(2)}" r="${rDot.toFixed(2)}" fill="#ffffff" opacity="0.86"/>`;
        } else if (kind === 'speed' || kind === 'volume' || kind === 'timer') {
          const barLen = Math.max(2.2, cross * (0.18 + prog * 0.48));
          if (vert) {
            out += `<line x1="${(x + 1.5).toFixed(2)}" y1="${posAlong.toFixed(2)}" x2="${(x + 1.5 + barLen).toFixed(2)}" y2="${posAlong.toFixed(2)}" stroke="#ffffff" stroke-width="1.25" stroke-linecap="round" opacity="0.74"/>`;
          } else {
            out += `<line x1="${posAlong.toFixed(2)}" y1="${(y + h - 1.5).toFixed(2)}" x2="${posAlong.toFixed(2)}" y2="${(y + h - 1.5 - barLen).toFixed(2)}" stroke="#ffffff" stroke-width="1.25" stroke-linecap="round" opacity="0.74"/>`;
          }
        } else if (kind === 'height') {
          // Blind slats denser near top (closed) and wider apart toward bottom
          const slatY = y + 2.2 + Math.pow(k / Math.max(1, nPips - 1), 1.45) * (h - 4.4);
          if (vert) {
            out += `<line x1="${(x + 2).toFixed(2)}" y1="${slatY.toFixed(2)}" x2="${(x + w - 4.5).toFixed(2)}" y2="${slatY.toFixed(2)}" stroke="#ffffff" stroke-width="1.0" opacity="0.68"/>`;
          } else {
            out += `<line x1="${posAlong.toFixed(2)}" y1="${(y + 2).toFixed(2)}" x2="${posAlong.toFixed(2)}" y2="${(y + h - 4).toFixed(2)}" stroke="#ffffff" stroke-width="1.0" opacity="0.68"/>`;
          }
        } else if (kind === 'angle' || kind === 'temperature') {
          const tickL = (k % 2 === 0) ? Math.min(4.8, cross * 0.34) : Math.min(2.8, cross * 0.20);
          if (vert) {
            out += `<line x1="${(x + 1.2).toFixed(2)}" y1="${posAlong.toFixed(2)}" x2="${(x + 1.2 + tickL).toFixed(2)}" y2="${posAlong.toFixed(2)}" stroke="#ffffff" stroke-width="${k % 2 === 0 ? '1.2' : '0.85'}" opacity="0.82"/>`;
          } else {
            out += `<line x1="${posAlong.toFixed(2)}" y1="${(y + 1.2).toFixed(2)}" x2="${posAlong.toFixed(2)}" y2="${(y + 1.2 + tickL).toFixed(2)}" stroke="#ffffff" stroke-width="${k % 2 === 0 ? '1.2' : '0.85'}" opacity="0.82"/>`;
          }
        } else if (kind === 'beam_pool') {
          const spread = 1.0 + prog * (cross * 0.36);
          if (vert) {
            const midX = x + w * 0.42;
            out += `<line x1="${(midX - spread).toFixed(2)}" y1="${posAlong.toFixed(2)}" x2="${(midX + spread).toFixed(2)}" y2="${posAlong.toFixed(2)}" stroke="#fef9c3" stroke-width="1.15" stroke-linecap="round" opacity="0.65"/>`;
          } else {
            const midY = y + h * 0.45;
            out += `<line x1="${posAlong.toFixed(2)}" y1="${(midY - spread).toFixed(2)}" x2="${posAlong.toFixed(2)}" y2="${(midY + spread).toFixed(2)}" stroke="#fef9c3" stroke-width="1.15" stroke-linecap="round" opacity="0.65"/>`;
          }
        }
      }
      out += `</g>`;
      return out;
    }

    function renderSliderTrackMarkup(optsTrk) {
      const pitch = Number(optsTrk.pitch ?? 2.2);
      const arrowStyle = optsTrk.arrows || 'chevron';
      const strokeCol = optsTrk.color || col.ink;
      const dashAttr = pitch <= 0.1 ? '' : ` stroke-dasharray="${(pitch * 0.95).toFixed(2)},${(pitch * 0.85).toFixed(2)}" stroke-linecap="round"`;
      const sw = 1.4;
      let mOut = '';

      // Emit an arrowhead or cap at (px, py) pointing in unit direction (ux, uy)
      const emitCap = (px, py, ux, uy, isMaxEnd) => {
        const nx = -uy, ny = ux; // perpendicular normal
        if (arrowStyle === 'none') return '';
        if (arrowStyle === 'ticks') {
          const hw = 2.1;
          return `<line x1="${(px + nx * hw).toFixed(2)}" y1="${(py + ny * hw).toFixed(2)}" x2="${(px - nx * hw).toFixed(2)}" y2="${(py - ny * hw).toFixed(2)}" stroke="${strokeCol}" stroke-width="1.35" stroke-linecap="round" pointer-events="none"/>`;
        }
        if (arrowStyle === 'dots') {
          const rDot = isMaxEnd ? 1.65 : 1.05;
          return `<circle cx="${px.toFixed(2)}" cy="${py.toFixed(2)}" r="${rDot.toFixed(2)}" fill="${strokeCol}" pointer-events="none"/>`;
        }
        const tipX = px + ux * 0.9, tipY = py + uy * 0.9;
        const bx = tipX - ux * 2.7, by = tipY - uy * 2.7;
        const hw = 1.75;
        if (arrowStyle === 'triangle') {
          return `<polygon points="${tipX.toFixed(2)},${tipY.toFixed(2)} ${(bx + nx * hw).toFixed(2)},${(by + ny * hw).toFixed(2)} ${(bx - nx * hw).toFixed(2)},${(by - ny * hw).toFixed(2)}" fill="${strokeCol}" pointer-events="none"/>`;
        }
        // Default: 'chevron'
        return `<polyline points="${(bx + nx * hw).toFixed(2)},${(by + ny * hw).toFixed(2)} ${tipX.toFixed(2)},${tipY.toFixed(2)} ${(bx - nx * hw).toFixed(2)},${(by - ny * hw).toFixed(2)}" fill="none" stroke="${strokeCol}" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" pointer-events="none"/>`;
      };

      const sMin = Number(optsTrk.sMin ?? 0), sMax = Number(optsTrk.sMax ?? 100);
      const startIsMax = sMin > sMax;

      if (optsTrk.kind === 'arc') {
        const { cx, cy, r, sDeg, eDeg } = optsTrk;
        const insetDeg = arrowStyle === 'none' ? 3.2 : 5.4;
        const a1 = sDeg + insetDeg, a2 = eDeg - insetDeg;
        if (a2 > a1 + 2) {
          const p1 = polarPt(cx, cy, r, a1);
          const p2 = polarPt(cx, cy, r, a2);
          const lg = Math.abs(a2 - a1) > 180 ? '1' : '0';
          mOut += `<path d="M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)} A ${r.toFixed(2)} ${r.toFixed(2)} 0 ${lg} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}" fill="none" stroke="${strokeCol}" stroke-width="${sw}"${dashAttr} opacity="0.88" pointer-events="none"/>`;
          // Tangent at angle deg (0=12 o'clock CW): CW unit tangent = (cos(rad), sin(rad)); CCW outward at a1 = (-cos(rad1), -sin(rad1))
          const rad1 = (a1 * Math.PI) / 180, rad2 = (a2 * Math.PI) / 180;
          mOut += emitCap(p1.x, p1.y, -Math.cos(rad1), -Math.sin(rad1), startIsMax);
          mOut += emitCap(p2.x, p2.y,  Math.cos(rad2),  Math.sin(rad2), !startIsMax);
        }
      } else {
        const { x1, y1, x2, y2 } = optsTrk;
        const dx = x2 - x1, dy = y2 - y1;
        const len = Math.hypot(dx, dy);
        if (len > 5) {
          const ux = dx / len, uy = dy / len;
          const inset = arrowStyle === 'none' ? 0.5 : 2.2;
          const sx = x1 + ux * inset, sy = y1 + uy * inset;
          const ex = x2 - ux * inset, ey = y2 - uy * inset;
          mOut += `<line x1="${sx.toFixed(2)}" y1="${sy.toFixed(2)}" x2="${ex.toFixed(2)}" y2="${ey.toFixed(2)}" stroke="${strokeCol}" stroke-width="${sw}"${dashAttr} opacity="0.88" pointer-events="none"/>`;
          mOut += emitCap(sx, sy, -ux, -uy, startIsMax);
          mOut += emitCap(ex, ey,  ux,  uy, !startIsMax);
        }
      }
      if (optsTrk.withHalo && mOut && !o.stencilMode) {
        const hCol = mlrsCatalogAutoContrastInk(strokeCol, 'rgba(15,23,42,0.82)', 'rgba(255,255,255,0.85)');
        return `<g pointer-events="none" style="filter:drop-shadow(0 0 1.1px ${hCol})">${mOut}</g>`;
      }
      return mOut;
    }

    function hexToRgba(hexStr, alphaVal) {
      const a = Math.max(0, Math.min(1, Number(alphaVal)));
      const mHex = String(hexStr || '').trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
      if (!mHex) return hexStr || `rgba(255,255,255,${a.toFixed(2)})`;
      let h = mHex[1];
      if (h.length === 3) h = h.split('').map(c => c + c).join('');
      const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
      return `rgba(${r},${g},${b},${a.toFixed(2)})`;
    }
    const bgImg = (facia.bgImage && facia.bgImage.dataUrl) ? facia.bgImage : null;
    let bgImgMarkup = '';
    if (bgImg) {
      const clipId = `bgclip_${u}`;
      const isNewDyn = Boolean(bgImg.presetId && STENCIL_DYNAMIC_THEMES.some(t => t.id === bgImg.presetId));
      const isDynMotif = isNewDyn || Boolean(bgImg.presetId && /^(sunflower|botanical_stem|lotus_stem|aurora_petal|env_zones|quad_accessible|b8_banded|perkins|brass_inlay|walnut)/.test(bgImg.presetId));
      const zScale = isDynMotif ? 1.0 : Math.max(0.3, Math.min(3.0, Number(bgImg.scale ?? 100) / 100));
      const panX = isDynMotif ? 0 : Number(bgImg.x ?? 0);
      const panY = isDynMotif ? 0 : Number(bgImg.y ?? 0);
      const fitMode = isDynMotif ? 'stretch' : (bgImg.fit || 'cover');
      const par = fitMode === 'contain' ? 'xMidYMid meet' : (fitMode === 'stretch' ? 'none' : 'xMidYMid slice');
      const iw = bp.glass.w * zScale, ih = bp.glass.h * zScale;
      const ix = bp.glass.x + (bp.glass.w - iw) / 2 + (panX / 100) * bp.glass.w;
      const iy = bp.glass.y + (bp.glass.h - ih) / 2 + (panY / 100) * bp.glass.h;
      const rawOp = Math.max(0.05, Math.min(1, Number(bgImg.opacity ?? 88) / 100));
      const effOp = darkPreview ? (glowLayers.artContours ? 0.08 : rawOp * 0.16) : rawOp;
      const liveBgHref = isDynMotif
        ? buildDynamicFaciaArtwork(m, tz, bgImg.presetId, { scale: bgImg.scale, x: bgImg.x, y: bgImg.y, bgColor: bgImg.bgColor || facia.bgColor, facia })
        : bgImg.dataUrl;
      let contourOverlay = '';
      if (darkPreview && lumCfg.enabled && glowLayers.artContours && isNewDyn) {
        const lmC = extractStencilLayoutMetrics(m, tz, facia);
        contourOverlay = `<g filter="url(#glow_${u})" opacity="0.62" pointer-events="none">${renderDynamicStencilThemeSvg(bgImg.presetId, lmC, { rawInner: true, contourOnly: true, contourColor: LUM_INK, scale: bgImg.scale, x: bgImg.x, y: bgImg.y })}</g>`;
      }
      // Control Safe-Zone Contrast Shield (feathered translucent halo behind controls so artwork never harms legibility)
      let safeShieldMarkup = '';
      if (!darkPreview && facia.bgSafeShield !== false) {
        const shFill = (col.mono || (facia.theme === 'pure_white')) ? 'rgba(255,255,255,0.42)' : 'rgba(9,13,22,0.46)';
        const shId = `sh_${u}`;
        safeShieldMarkup = `<defs><filter id="${shId}" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.6"/></filter></defs><g filter="url(#${shId})" pointer-events="none">`;
        bp.slots.forEach(ss => {
          if (ss.type === 'circle') safeShieldMarkup += `<circle cx="${ss.cx}" cy="${ss.cy}" r="${(ss.r + 2.2).toFixed(1)}" fill="${shFill}"/>`;
          else if (ss.type === 'rect' || ss.type === 'rocker' || ss.type === 'vbar' || ss.type === 'hbar') safeShieldMarkup += `<rect x="${(ss.x - 1.8).toFixed(1)}" y="${(ss.y - 1.8).toFixed(1)}" width="${(ss.w + 3.6).toFixed(1)}" height="${(ss.h + 3.6).toFixed(1)}" rx="5" fill="${shFill}"/>`;
        });
        safeShieldMarkup += `</g>`;
      }
      bgImgMarkup = `<defs><clipPath id="${clipId}"><rect x="${bp.glass.x}" y="${bp.glass.y}" width="${bp.glass.w}" height="${bp.glass.h}" rx="${bp.glass.rx}"/></clipPath></defs>` +
        `<g clip-path="url(#${clipId})" pointer-events="none" style="pointer-events:none"><image pointer-events="none" style="pointer-events:none" href="${escXml(liveBgHref)}" x="${ix.toFixed(2)}" y="${iy.toFixed(2)}" width="${iw.toFixed(2)}" height="${ih.toFixed(2)}" preserveAspectRatio="${par}" opacity="${effOp.toFixed(2)}"/>${contourOverlay}${safeShieldMarkup}</g>`;
    }

    let body = `${defs}
      <rect x="${bp.outer.x}" y="${bp.outer.y}" width="${bp.outer.w}" height="${bp.outer.h}" rx="${bp.outer.rx}" fill="${bgCol}" stroke="${bdrCol}" stroke-width="2"${borderGlow}/>
      <rect x="${bp.glass.x}" y="${bp.glass.y}" width="${bp.glass.w}" height="${bp.glass.h}" rx="${bp.glass.rx}" fill="${glassCol}" stroke="${bdrCol}" stroke-width="0.8"${borderGlow}/>${bgImgMarkup}`;

    if (facia.bgPattern === 'grid' || facia.bgPattern === 'brushed') {
      body += `<rect x="${bp.glass.x}" y="${bp.glass.y}" width="${bp.glass.w}" height="${bp.glass.h}" rx="${bp.glass.rx}" fill="url(#pat_${u})" pointer-events="none"/>`;
    }

    const panelFontObj = FACIA_FONTS[facia.fontFamily || 'sans'] || FACIA_FONTS.sans;
    const panelFontStack = panelFontObj.stack;
    const panelFontScale = Math.max(0.6, Math.min(1.6, Number(facia.fontScale || 100) / 100));
    const headerGlow = isHdrLum ? ` filter="url(#glow_${u})"` : '';
    const hdrInk = darkPreview ? (isHdrLum ? LUM_INK : DIM_NIGHT_INK) : col.subInk;

    if (facia.panelTitle) {
      const titleTxt = String(facia.panelTitle).trim().toUpperCase();
      const hdrCol = darkPreview ? (isHdrLum ? LUM_CORE : DIM_NIGHT_INK) : (facia.headerColor || (bgImg ? '#f8fafc' : hdrInk));
      if (bp.outer && bp.outer.rx >= bp.outer.w * 0.45 && bp.outer.w === bp.outer.h) {
        const tcx = bp.glass.x + bp.glass.w / 2;
        const tcy = bp.glass.y + bp.glass.h / 2;
        const ringS = bp.slots.find(x => x.type === 'ring');
        const tr = (m.layout === 'k_display') ? 54.5 : (ringS ? Math.max(20, ringS.rIn - 5.5) : (bp.glass.w * 0.34));
        const halfSw = (m.layout === 'k_display') ? 27 : 48;
        const tArcId = `ptArc_${u}`;
        const pA = polarPt(tcx, tcy, tr, -halfSw);
        const pB = polarPt(tcx, tcy, tr, halfSw);
        const pillBg = (!darkPreview && bgImg)
          ? `<path d="M ${pA.x.toFixed(2)} ${pA.y.toFixed(2)} A ${tr.toFixed(2)} ${tr.toFixed(2)} 0 0 1 ${pB.x.toFixed(2)} ${pB.y.toFixed(2)}" fill="none" stroke="rgba(15,23,42,0.78)" stroke-width="5.6" stroke-linecap="round"/>`
          : '';
        body += `<defs><path id="${tArcId}" d="M ${pA.x.toFixed(2)} ${pA.y.toFixed(2)} A ${tr.toFixed(2)} ${tr.toFixed(2)} 0 0 1 ${pB.x.toFixed(2)} ${pB.y.toFixed(2)}"/></defs>` + pillBg;
        const pTitleArcFs = Math.max(2.1, Math.min(3.35 * panelFontScale, (Math.PI * tr * (halfSw * 2 / 180)) / Math.max(1, titleTxt.length * 0.62)));
        body += `<text font-family="${escXml(panelFontStack)}" font-size="${pTitleArcFs.toFixed(2)}" font-weight="800" letter-spacing="0.35" fill="${hdrCol}"${headerGlow} pointer-events="none"><textPath href="#${tArcId}" startOffset="50%" text-anchor="middle" dy="0.34em">${escXml(titleTxt)}</textPath></text>`;
      } else {
        body += `<text x="${(bp.vw / 2).toFixed(1)}" y="${bp.titleY}" text-anchor="middle" font-family="${escXml(panelFontStack)}" font-size="${(7.2 * panelFontScale).toFixed(2)}" font-weight="800" letter-spacing="0.7" fill="${hdrCol}"${headerGlow} pointer-events="none">${escXml(titleTxt)}</text>`;
      }
    } else if (facia.hideLogo === false) {
      body += `<text x="${bp.glass.x + 12}" y="${bp.titleY}" font-family="Inter,system-ui,sans-serif" font-size="8" font-weight="800" fill="${col.subInk}" pointer-events="none">MiBOXER®</text>`;
    }

    if (bp.cutout) {
      body += `<rect x="${bp.cutout.x}" y="${bp.cutout.y}" width="${bp.cutout.w}" height="${bp.cutout.h}" rx="${bp.cutout.rx}" fill="${o.stencilMode ? '#ffffff' : '#090b10'}" stroke="${col.padStroke}" stroke-width="0.9" stroke-dasharray="${o.stencilMode ? '2,1.5' : 'none'}" pointer-events="none"/>`;
      if (!o.stencilMode && bp.cutout.text) {
        body += `<text x="${(bp.cutout.x + bp.cutout.w / 2).toFixed(1)}" y="${(bp.cutout.y + bp.cutout.h * 0.74).toFixed(1)}" text-anchor="middle" fill="#f97316" font-family="monospace" font-size="11" font-weight="800" pointer-events="none">${escXml(bp.cutout.text)}</text>`;
      }
    }

    if (facia.showLedPinhole) {
      const dims = getPhysicalDims(m);
      const lx = (bp.vw * (dims.led_x_pct || 50)) / 100;
      const ly = (bp.vh * (dims.led_y_pct || 8)) / 100;
      body += `<circle cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="1.5" fill="${o.stencilMode ? '#ffffff' : col.bg}" stroke="${col.padStroke}" stroke-width="0.6" pointer-events="none"/>`;
    }

    // Automatic box-aware autofit with per-pad font family, font scale, and top/bottom icon positioning
    function resolvePadFont(cfg) {
      const fKey = (cfg && cfg.fontFamily) || facia.fontFamily || 'sans';
      const fObj = FACIA_FONTS[fKey] || FACIA_FONTS.sans;
      const scPct = (cfg && cfg.fontScale) ? Number(cfg.fontScale) : Number(facia.fontScale || 100);
      const fScale = Math.max(0.6, Math.min(1.6, (scPct || 100) / 100));
      return { stack: fObj.stack, charFactor: fObj.charFactor || 0.55, scale: fScale };
    }

    function fitText(str, maxW, desiredFs, minFs, charFactor) {
      const s = String(str || '').trim();
      if (!s) return { text: '', lines: [], fs: minFs };
      const usableW = Math.max(8, maxW - 1.6);
      const cf = charFactor || 0.54;
      const dFs = desiredFs || 8.5;
      const floorFs = Math.max(1.8, Math.min(minFs || 2.6, dFs));
      const oneLineFs = usableW / Math.max(1, s.length * cf);
      // Fits comfortably on 1 line above floorFs -> keep single line (ZERO ellipsis)
      if (oneLineFs >= floorFs) {
        return { text: s, lines: [s], fs: Math.min(dFs, oneLineFs) };
      }
      // Try splitting onto 2 balanced lines at a natural break (space, slash, dot, hyphen)
      const parts = s.split(/[\s\/\-·]+/).filter(Boolean);
      if (parts.length >= 2) {
        let bestL = parts[0], bestR = parts.slice(1).join(' '), bestMaxLen = Math.max(bestL.length, bestR.length);
        for (let i = 1; i < parts.length; i++) {
          const l = parts.slice(0, i).join(' ');
          const r = parts.slice(i).join(' ');
          const mx = Math.max(l.length, r.length);
          if (mx < bestMaxLen) { bestL = l; bestR = r; bestMaxLen = mx; }
        }
        const twoFs = Math.max(1.9, Math.min(dFs * 0.9, usableW / Math.max(1, bestMaxLen * cf)));
        return { text: s, lines: [bestL, bestR], fs: twoFs };
      }
      // Single long token: auto-scale font cleanly so 100% of characters print (never truncate with '…')
      return { text: s, lines: [s], fs: Math.max(1.8, Math.min(dFs, oneLineFs)) };
    }

    function resolveIconObj(icoKey, cfg, isEndSlot) {
      if (!icoKey || icoKey === 'none') return null;
      if (isEndSlot && cfg && cfg.customEndSvg) {
        return { svg: cfg.customEndSvg, vb: Number(cfg.customEndVb || 24) };
      }
      if (!isEndSlot && cfg && cfg.customSvg && (icoKey === 'custom' || String(icoKey).indexOf(':') !== -1 || !FACIA_ICONS[icoKey])) {
        return { svg: cfg.customSvg, vb: Number(cfg.customVb || 24) };
      }
      const std = FACIA_ICONS[icoKey];
      return (std && std.svg) ? { svg: std.svg, vb: 24 } : null;
    }

    function paintIconMarkup(icoObj, x, y, sz, inkCol) {
      if (!icoObj || !icoObj.svg) return '';
      const vb = icoObj.vb || 24;
      const colored = icoObj.svg.replace(/currentColor/g, inkCol);
      return `<g transform="translate(${x.toFixed(2)},${y.toFixed(2)}) scale(${(sz / vb).toFixed(4)})" pointer-events="none">${colored}</g>`;
    }

    function renderModeBadgeOverlay(cx, cy, bw, bh, cfg, inkCol) {
      if (!cfg || !cfg.segmentMode || cfg.segmentMode === 'slider') return '';
      const steps = (cfg.multifunc && cfg.multifunc.enabled) ? Math.max(2, Math.min(8, Number(cfg.multifunc.steps || 4))) : 0;
      const isToggle = !steps && (cfg.segmentMode === 'toggle' || cfg.badgeStyle === 'toggle');
      if (!steps && !isToggle) return '';
      const w = Math.min(bw * 0.72, 22);
      const yTop = cy + Math.min(bh * 0.34, 7.5);
      if (steps > 0) {
        const gap = 1.2;
        const barW = Math.max(1.4, (w - gap * (steps - 1)) / steps);
        const startX = cx - (steps * barW + (steps - 1) * gap) / 2;
        let bars = '';
        for (let i = 0; i < steps; i++) {
          const frac = (i + 1) / steps;
          const hBar = 1.4 + frac * 3.0;
          bars += `<rect x="${(startX + i * (barW + gap)).toFixed(2)}" y="${(yTop + 4.4 - hBar).toFixed(2)}" width="${barW.toFixed(2)}" height="${hBar.toFixed(2)}" rx="0.5" fill="${inkCol}" opacity="${(0.45 + frac * 0.55).toFixed(2)}" pointer-events="none"/>`;
        }
        return bars;
      }
      const pillW = Math.min(w, 12), pillH = 4.2;
      const px = cx - pillW / 2, py = yTop;
      return `<g pointer-events="none"><rect x="${px.toFixed(2)}" y="${py.toFixed(2)}" width="${pillW.toFixed(2)}" height="${pillH.toFixed(2)}" rx="${(pillH / 2).toFixed(2)}" fill="none" stroke="${inkCol}" stroke-width="0.9" opacity="0.8"/><circle cx="${(px + pillW * 0.74).toFixed(2)}" cy="${(py + pillH / 2).toFixed(2)}" r="1.35" fill="${inkCol}" opacity="0.9"/></g>`;
    }
    function drawGlyphContent(cx, cy, bw, bh, cfg, fallbackLbl, fallbackSub) {
      // Default wide pads (bw >= bh * 1.32) to 'left' if iconPos not explicitly set, else 'top'
      const rawPos = (cfg && cfg.iconPos) || '';
      const iconPos = rawPos || ((bw >= bh * 1.45 && cfg && cfg.segmentMode === 'slider') ? 'left' : 'top');
      const icoKey = iconPos === 'none' ? 'none' : ((cfg && cfg.icon) || (cfg && cfg.customSvg ? 'custom' : 'none'));
      const ico = resolveIconObj(icoKey, cfg, false);
      const hasIco = Boolean(ico && ico.svg);

      const endKey = iconPos === 'both' ? ((cfg && cfg.iconEnd) || icoKey) : 'none';
      const icoEnd = resolveIconObj(endKey, cfg, true);
      const hasEndIco = Boolean(iconPos === 'both' && icoEnd && icoEnd.svg);

      const rawLbl = (cfg && cfg.label !== undefined) ? String(cfg.label) : (fallbackLbl || '');
      const rawSub = (cfg && cfg.sublabel !== undefined) ? String(cfg.sublabel) : '';
      const gsTxt = getPadGlowState(cfg, Boolean(cfg && cfg._isSliderSlot));
      const slotLum = gsTxt.iconLum;
      const effSt = (cfg && cfg.style) || defStyle;
      const forcedInk = effSt === 'dark_pill' ? '#ffffff' : (effSt === 'light_pill' ? '#0f172a' : null);
      const forcedSub = effSt === 'dark_pill' ? '#cbd5e1' : (effSt === 'light_pill' ? '#334155' : null);
      const ink = darkPreview ? (slotLum ? LUM_CORE : DIM_NIGHT_INK) : ((cfg && cfg.color) || forcedInk || col.ink);
      const effSubInk = darkPreview ? (slotLum ? LUM_INK : DIM_NIGHT_INK) : (forcedSub || col.subInk);
      const haloAttr = (!darkPreview && ((bgImg && effSt === 'minimal') || (cfg && cfg.sliderGraphic && cfg.sliderGraphic !== 'none'))) ? ` paint-order="stroke" stroke="${ink === '#ffffff' || ink === '#f8fafc' ? 'rgba(15,23,42,0.75)' : 'rgba(255,255,255,0.82)'}" stroke-width="0.55" stroke-linejoin="round"` : '';
      const glowGrp = (darkPreview && slotLum) ? (gsTxt.filter || ` filter="url(#glow_${u})"`) : '';
      const pf = resolvePadFont(cfg);

      const padW = Math.max(8, bw - 2.6);
      const padH = Math.max(8, bh - 2.6);
      let out = '';

      // HORIZONTAL LAYOUT ('left', 'right', 'both'): Icon(s) sit beside centered Main + Sub text!
      if ((iconPos === 'left' || iconPos === 'right' || iconPos === 'both') && (hasIco || hasEndIco)) {
        const icoSz = Math.max(4.6, Math.min(11.5, padH * 0.58, padW * (iconPos === 'both' ? 0.22 : 0.28)));
        const sideGap = 1.8;
        const reservedW = (hasIco ? icoSz + sideGap : 0) + (hasEndIco ? icoSz + sideGap : 0);
        const textAvailW = Math.max(7, padW - reservedW);
        const textCx = iconPos === 'left'
          ? (cx + (hasIco ? (icoSz + sideGap) * 0.46 : 0))
          : iconPos === 'right'
            ? (cx - (hasIco ? (icoSz + sideGap) * 0.46 : 0))
            : cx;

        const baseLblFs = Math.min(7.4, padH * 0.36) * pf.scale;
        const lblFit = rawLbl ? fitText(rawLbl, textAvailW + 2.2, baseLblFs, 3.0, pf.charFactor) : { text: '', fs: 0 };
        const wantSub = Boolean(rawSub && padH >= 11.0);
        const baseSubFs = Math.min(4.8, (lblFit.fs || padH * 0.25) * 0.74);
        const subFit = wantSub ? fitText(rawSub, textAvailW + 2.4, baseSubFs, 2.7, pf.charFactor) : { text: '', fs: 0 };

        const emitFittedLines = (xPos, yTop, fit, weight, fillCol) => {
          const lns = (fit.lines && fit.lines.length) ? fit.lines : (fit.text ? [fit.text] : []);
          let curY = yTop, res = '';
          lns.forEach((ln) => {
            res += `<text x="${xPos.toFixed(2)}" y="${(curY + fit.fs * 0.82).toFixed(2)}" text-anchor="middle" font-family="${escXml(pf.stack)}" font-size="${fit.fs.toFixed(2)}" font-weight="${weight}" fill="${fillCol}"${haloAttr} pointer-events="none">${escXml(ln)}</text>`;
            curY += fit.fs * 1.10;
          });
          return { svg: res, height: lns.length * fit.fs * 1.10 };
        };

        const lblCount = (lblFit.lines && lblFit.lines.length) || (lblFit.text ? 1 : 0);
        const subCount = (subFit.lines && subFit.lines.length) || (subFit.text ? 1 : 0);
        const tH = lblCount * lblFit.fs * 1.10 + subCount * subFit.fs * 1.12;
        let ty = cy - tH / 2;
        if (lblFit.text) {
          const lr = emitFittedLines(textCx, ty, lblFit, '800', ink);
          out += lr.svg;
          ty += lr.height;
        }
        if (subFit.text) {
          const sr = emitFittedLines(textCx, ty, subFit, '700', effSubInk);
          out += sr.svg;
        }

        const iy = cy - icoSz / 2;
        if (hasIco && (iconPos === 'left' || iconPos === 'both')) {
          const ix = iconPos === 'both' ? (cx - padW / 2 + 1.2) : Math.max(cx - padW / 2 + 1.0, textCx - textAvailW / 2 - icoSz - 0.6);
          out += paintIconMarkup(ico, ix, iy, icoSz, ink);
        } else if (hasIco && iconPos === 'right') {
          const ix = Math.min(cx + padW / 2 - icoSz - 1.0, textCx + textAvailW / 2 + 0.6);
          out += paintIconMarkup(ico, ix, iy, icoSz, ink);
        }
        if (hasEndIco) {
          const ixEnd = cx + padW / 2 - icoSz - 1.2;
          out += paintIconMarkup(icoEnd, ixEnd, iy, icoSz, ink);
        }
        return out;
      }

      // VERTICAL LAYOUT ('top', 'bottom', or 'none')
      const minD = Math.min(padW, padH);
      const _preExplicitSub = Boolean(cfg && cfg.sublabel !== undefined && String(cfg.sublabel).trim() !== '');
      const _preRawSub = (cfg && cfg.sublabel !== undefined) ? String(cfg.sublabel).trim() : String(fallbackSub || '').trim();
      const _preWantSub = Boolean(_preRawSub && (_preExplicitSub ? bh >= 17.5 : bh >= (hasIco ? 23.5 : 15.0)));
      const baseLblFs = Math.min(7.8, minD * (hasIco ? (_preWantSub ? 0.24 : 0.285) : 0.36)) * pf.scale;
      const lblFit = rawLbl ? fitText(rawLbl, padW, baseLblFs, 3.2, pf.charFactor) : { text: '', fs: 0 };
      const baseSubFs = Math.min(4.9, (lblFit.fs || minD * 0.22 * pf.scale) * 0.72);
      const explicitSub = Boolean(cfg && cfg.sublabel !== undefined && String(cfg.sublabel).trim() !== '');
      const wantSub = Boolean(rawSub && (explicitSub ? padH >= 17.5 : padH >= (hasIco ? 23.5 : 15.0)));
      const subFit = wantSub ? fitText(rawSub, padW, baseSubFs, 2.8, pf.charFactor) : { text: '', fs: 0 };

      const lblLines = (lblFit.lines && lblFit.lines.length) || (lblFit.text ? 1 : 0);
      const subLines = (subFit.lines && subFit.lines.length) || (subFit.text ? 1 : 0);
      const textBlockH = lblLines * lblFit.fs * 1.12 + subLines * subFit.fs * 1.15;
      const availForIco = hasIco ? (textBlockH > 0 ? Math.max(4.8, padH - textBlockH - 2.2) : Math.min(padW * 0.68, padH * 0.68)) : 0;
      const icoSz = hasIco ? Math.max(4.8, Math.min(13.2, availForIco)) : 0;

      const gap = (hasIco && textBlockH > 0) ? 1.8 : 0;
      const totalH = icoSz + gap + textBlockH;
      let yCursor = cy - totalH / 2;

      const renderIconAt = (iy) => {
        const ix = cx - icoSz / 2;
        return paintIconMarkup(ico, ix, iy, icoSz, ink);
      };
      const renderTextAt = (yStart) => {
        let ty = yStart, tOut = '';
        if (lblFit.text) {
          const lns = (lblFit.lines && lblFit.lines.length) ? lblFit.lines : [lblFit.text];
          lns.forEach((ln) => {
            tOut += `<text x="${cx.toFixed(2)}" y="${(ty + lblFit.fs * 0.82).toFixed(2)}" text-anchor="middle" font-family="${escXml(pf.stack)}" font-size="${lblFit.fs.toFixed(2)}" font-weight="800" fill="${ink}"${haloAttr} pointer-events="none">${escXml(ln)}</text>`;
            ty += lblFit.fs * 1.12;
          });
        }
        if (subFit.text) {
          const lnsS = (subFit.lines && subFit.lines.length) ? subFit.lines : [subFit.text];
          lnsS.forEach((ln) => {
            tOut += `<text x="${cx.toFixed(2)}" y="${(ty + subFit.fs * 0.82).toFixed(2)}" text-anchor="middle" font-family="${escXml(pf.stack)}" font-size="${subFit.fs.toFixed(2)}" font-weight="700" fill="${effSubInk}"${haloAttr} pointer-events="none">${escXml(ln)}</text>`;
            ty += subFit.fs * 1.15;
          });
        }
        return tOut;
      };

      if (hasIco && iconPos === 'bottom') {
        out += renderTextAt(yCursor);
        out += renderIconAt(yCursor + textBlockH + gap);
      } else {
        if (hasIco) {
          out += renderIconAt(yCursor);
          yCursor += icoSz + gap;
        }
        out += renderTextAt(yCursor);
      }
      out += renderModeBadgeOverlay(cx, cy, bw, bh, cfg, ink);
      return glowGrp ? `<g${glowGrp}>${out}</g>` : out;
    }

    function padColors(cfg, isSliderOrWheel) {
      const st = (cfg && cfg.style) || defStyle;
      const gs = getPadGlowState(cfg, Boolean(isSliderOrWheel));
      const slotLum = gs.strokeLum;
      if (darkPreview) {
        if (st === 'blank') return { st, fill: '#0b1220', stroke: 'none', dash: '', op: '0.25', lum: false, glowFilter: '', gs };
        return {
          st,
          fill: gs.boosted ? 'rgba(16, 185, 129, 0.20)' : (slotLum ? 'rgba(16, 185, 129, 0.11)' : '#0f172a'),
          stroke: slotLum ? (gs.boosted ? LUM_CORE : LUM_INK) : '#1e293b',
          dash: '',
          op: '1',
          lum: slotLum,
          glowFilter: gs.filter,
          gs
        };
      }
      const pStroke = slotLum ? '#10b981' : (facia.boundaryColor || col.padStroke);
      if (st === 'blank') return { st, fill: glassCol, stroke: showStencilSlots ? pStroke : 'none', dash: showStencilSlots ? '2 2' : '', op: showStencilSlots ? '0.45' : '1', lum: slotLum, glowFilter: '', gs };
      if (st === 'minimal') return { st, fill: glassCol, stroke: showStencilSlots ? pStroke : 'none', dash: showStencilSlots ? '1.5 1.5' : '', op: '1', lum: slotLum, glowFilter: '', gs };
      if (st === 'outline') return { st, fill: glassCol, stroke: pStroke, dash: '', op: '1', lum: slotLum, glowFilter: '', gs };
      if (st === 'dark_pill') {
        const a = bgImg ? Math.max(0.76, Number(bgImg.padAlpha ?? 86) / 100) : 0.92;
        return { st: 'dark_pill', fill: `rgba(15, 23, 42, ${a.toFixed(2)})`, stroke: slotLum ? '#10b981' : '#f8fafc', dash: '', op: '1', lum: slotLum, forceInk: '#ffffff', forceSub: '#cbd5e1', glowFilter: '', gs };
      }
      if (st === 'light_pill') {
        const a = bgImg ? Math.max(0.82, Number(bgImg.padAlpha ?? 88) / 100) : 0.95;
        return { st: 'light_pill', fill: `rgba(255, 255, 255, ${a.toFixed(2)})`, stroke: slotLum ? '#10b981' : '#0f172a', dash: '', op: '1', lum: slotLum, forceInk: '#0f172a', forceSub: '#334155', glowFilter: '', gs };
      }
      const padAlphaPct = bgImg ? Number(bgImg.padAlpha ?? 72) : 100;
      const pFill = (cfg && cfg.fill)
        || (bgImg ? hexToRgba(col.padFill || '#ffffff', padAlphaPct / 100) : (facia.bgColor ? 'rgba(255,255,255,0.06)' : col.padFill));
      const bgStroke = bgImg ? (facia.boundaryColor || (col.mono ? col.padStroke : 'rgba(15,23,42,0.75)')) : pStroke;
      return { st: 'keycap', fill: pFill, stroke: slotLum ? '#10b981' : bgStroke, dash: '', op: '1', lum: slotLum, glowFilter: '', gs };
    }

    function selRingRect(x, y, w, h, rx) {
      return `<rect x="${(x - 1.6).toFixed(1)}" y="${(y - 1.6).toFixed(1)}" width="${(w + 3.2).toFixed(1)}" height="${(h + 3.2).toFixed(1)}" rx="${rx + 1.5}" fill="none" stroke="${col.accent}" stroke-width="1.8" stroke-dasharray="3 1.5" pointer-events="none"/>`;
    }

    bp.slots.forEach(s => {
      // Check if this slot is a touch surface that has been segmented!
      const surfCfg = s.surf ? tz[s.surf] : null;
      const isSeg = Boolean(surfCfg && surfCfg.enabled && Number(surfCfg.segments) >= 2);

      if (s.type === 'ring') {
        if (isSeg) {
          const n = Math.min(12, Math.max(2, Number(surfCfg.segments || 6)));
          const span = 360 / n;
          const off = Number(surfCfg.offset_deg || 0);
          const ringThick = Math.max(8, s.rOut - s.rIn);
          for (let i = 0; i < n; i++) {
            const sKey = `hue_seg_${i + 1}`;
            const cfg = pads[sKey] || {};
            const pc = padColors(cfg, true);
            const sDeg = off + i * span + 3.0, eDeg = off + (i + 1) * span - 3.0;
            const midDeg = ((off + (i + 0.5) * span) % 360 + 360) % 360;
            const d = ringWedgePath(s.cx, s.cy, s.rIn, s.rOut, sDeg, eDeg);
            const isSelected = selKey === sKey;
            const isLumSeg = pc.lum;
            const glowSeg = pc.glowFilter || '';
            const hasSegGfx = Boolean(!darkPreview && cfg && cfg.sliderGraphic && cfg.sliderGraphic !== 'none');
            const ringTransBg = Boolean(!darkPreview && bgImg && cfg.style !== 'dark_pill' && cfg.style !== 'light_pill');
            if (hasSegGfx && pc.st !== 'blank') {
              body += renderSliderGraphicOverlay({ shape: 'wedge', uid: `${u}_rg_${i}`, graphic: cfg.sliderGraphic, cx: s.cx, cy: s.cy, rIn: s.rIn, rOut: s.rOut, sDeg, eDeg, sMin: cfg.sliderMin ?? 0, sMax: cfg.sliderMax ?? 100 });
            }
            body += `<path class="mbx-seg-hit" data-seg-act="${sKey}" data-pad-key="${sKey}" data-sdeg="${sDeg.toFixed(1)}" data-edeg="${eDeg.toFixed(1)}" data-cx="${s.cx}" data-cy="${s.cy}" data-rin="${s.rIn}" data-rout="${s.rOut}" ${pc.st === 'blank' ? 'data-blanked="1"' : ''} d="${d}" fill="${(ringTransBg || hasSegGfx) ? 'rgba(0,0,0,0.001)' : pc.fill}" pointer-events="all" stroke="${isSelected ? col.accent : ((ringTransBg || hasSegGfx) ? 'rgba(255,255,255,0.65)' : pc.stroke)}" stroke-width="${isSelected ? 2 : 1.05}" ${pc.dash ? `stroke-dasharray="${pc.dash}"` : ''}${glowSeg} style="cursor:pointer"/>`;

            const defL = (surfCfg.labels && surfCfg.labels[i]) || `${i + 1}`;
            const lblStr = (cfg && cfg.label !== undefined) ? String(cfg.label).trim() : defL;
            const arcSpan = Math.max(10, eDeg - sDeg);
            // Default wide ring segments (>= 50 deg) to 'left' so icon sits in the angular flank beside Main+Sub text!
            const physArcLen = (arcSpan * Math.PI / 180) * ((s.rIn + s.rOut) / 2);
            const iconPos = (cfg && cfg.iconPos) || ((arcSpan >= 68 && physArcLen >= 42) ? 'left' : 'top');
            const icoKey = iconPos === 'none' ? 'none' : ((cfg && cfg.icon) || (cfg && cfg.customSvg ? 'custom' : 'none'));
            const ico = resolveIconObj(icoKey, cfg, false);
            const hasIco = Boolean(ico && ico.svg);
            const endKey = iconPos === 'both' ? ((cfg && cfg.iconEnd) || icoKey) : 'none';
            const icoEnd = resolveIconObj(endKey, cfg, true);
            const hasEndIco = Boolean(iconPos === 'both' && icoEnd && icoEnd.svg);

            const autoBgInk = hasSegGfx ? '#ffffff'
              : (ringTransBg && bgImg.presetId === 'sunflower_auto') ? '#0f172a'
              : (ringTransBg && bgImg.presetId === 'env_zones_auto') ? ((i % 4 === 2) ? '#ffffff' : '#0f172a')
              : (ringTransBg && bgImg.presetId === 'perkins_auto') ? ((i % 2 === 0) ? '#09090b' : '#facc15')
              : null;
            const autoBgSub = autoBgInk === '#0f172a' ? '#1e293b' : (autoBgInk === '#ffffff' ? '#f1f5f9' : null);
            const ink = darkPreview ? (isLumSeg ? LUM_CORE : DIM_NIGHT_INK) : ((cfg && cfg.color) || autoBgInk || (ringTransBg ? col.ink : (pc.forceInk || col.ink)));
            const segSubInk = darkPreview ? (isLumSeg ? LUM_INK : DIM_NIGHT_INK) : (autoBgSub || (ringTransBg ? col.subInk : (pc.forceSub || col.subInk)));
            const ringHalo = (!darkPreview && (bgImg || hasSegGfx)) ? ` paint-order="stroke" stroke="${(ink === '#ffffff' || ink === '#f8fafc' || ink === '#facc15' || ink === '#f1f5f9') ? 'rgba(15,23,42,0.90)' : 'rgba(254,252,232,0.92)'}" stroke-width="1.35" stroke-linejoin="round" stroke-linecap="round"` : '';
            const pf = resolvePadFont(cfg);

            if (pc.st !== 'blank') {
              const isLowerArc = midDeg > 95 && midDeg < 265;
              const isSlider = Boolean(cfg && cfg.segmentMode === 'slider');
              const isMf = Boolean(!isSlider && cfg && cfg.multifunc && cfg.multifunc.enabled);
              const sMin = Number(cfg.sliderMin ?? 0);
              const sMax = Number(cfg.sliderMax ?? 100);
              const rawSubTrim = (cfg && cfg.sublabel !== undefined) ? String(cfg.sublabel).trim() : '';
              const subHidden = Boolean((cfg && cfg.hideSublabel) || /^(none|off|-)$/i.test(rawSubTrim));
              const subStr = subHidden ? ''
                : (rawSubTrim !== '' ? rawSubTrim
                : isSlider ? `${sMin}→${sMax}%`
                : isMf ? `1-${cfg.multifunc.steps || 4} • Hold` : '');

              // Helper: emit curved text along reading-order sub-arc [readStartDeg -> readEndDeg]
              const emitSubArcText = (idSuffix, rBand, rStartDeg, rEndDeg, txt, desiredFs, minFs, weight, fillCol, fontStack) => {
                if (!txt) return;
                const subSpan = Math.abs(rEndDeg - rStartDeg);
                if (subSpan < 8) return;
                const arcLen = (subSpan * Math.PI / 180) * rBand;
                const fitted = fitText(txt, arcLen + 2.5, desiredFs, minFs, pf.charFactor);
                if (!fitted.text) return;
                const pStart = polarPt(s.cx, s.cy, rBand, rStartDeg);
                const pEnd = polarPt(s.cx, s.cy, rBand, rEndDeg);
                const sweep = isLowerArc ? '0' : '1';
                const lgFlag = subSpan > 180 ? '1' : '0';
                const arcId = `arc_${u}_${i}_${idSuffix}`;
                body += `<defs><path id="${arcId}" d="M ${pStart.x.toFixed(2)} ${pStart.y.toFixed(2)} A ${rBand.toFixed(2)} ${rBand.toFixed(2)} 0 ${lgFlag} ${sweep} ${pEnd.x.toFixed(2)} ${pEnd.y.toFixed(2)}"/></defs>`;
                body += `<text font-family="${escXml(fontStack || pf.stack)}" font-size="${fitted.fs.toFixed(2)}" font-weight="${weight}" fill="${fillCol}"${ringHalo} pointer-events="none"><textPath href="#${arcId}" startOffset="50%" text-anchor="middle" dy="0.34em">${escXml(fitted.text)}</textPath></text>`;
              };

              if (arcSpan >= 42) {
                // Reading-order left-to-right angles along the arc (so 'Left' is ALWAYS visual left, even on bottom slices!)
                const padAng = Math.min(5.5, arcSpan * 0.08);
                const readLeftDeg  = isLowerArc ? (eDeg - padAng) : (sDeg + padAng);
                const readRightDeg = isLowerArc ? (sDeg + padAng) : (eDeg - padAng);
                const dirSign = isLowerArc ? -1 : 1; // +dirSign moves from visual-left toward visual-right

                const rMid = s.rIn + ringThick * 0.50;
                const icoSz = Math.max(4.8, Math.min(7.4, ringThick * 0.44));
                const icoSpanDeg = Math.min(arcSpan * 0.30, ((icoSz + 2.4) / Math.max(12, rMid)) * (180 / Math.PI));

                if ((iconPos === 'left' || iconPos === 'right' || iconPos === 'both') && (hasIco || hasEndIco)) {
                  // ANGULAR FLANK PLACEMENT: Icon(s) sit on Left / Right / Both flanks at rMid; Main + Sub text stay centered!
                  let txtLeftDeg = readLeftDeg;
                  let txtRightDeg = readRightDeg;

                  if (hasIco && (iconPos === 'left' || iconPos === 'both')) {
                    const iDeg = readLeftDeg + dirSign * (icoSpanDeg * 0.48);
                    const ip = polarPt(s.cx, s.cy, rMid, iDeg);
                    body += paintIconMarkup(ico, ip.x - icoSz / 2, ip.y - icoSz / 2, icoSz, ink);
                    txtLeftDeg += dirSign * (icoSpanDeg * 0.95);
                  }
                  if (hasIco && iconPos === 'right') {
                    const iDeg = readRightDeg - dirSign * (icoSpanDeg * 0.48);
                    const ip = polarPt(s.cx, s.cy, rMid, iDeg);
                    body += paintIconMarkup(ico, ip.x - icoSz / 2, ip.y - icoSz / 2, icoSz, ink);
                    txtRightDeg -= dirSign * (icoSpanDeg * 0.95);
                  }
                  if (hasEndIco) {
                    const iDegEnd = readRightDeg - dirSign * (icoSpanDeg * 0.48);
                    const ipEnd = polarPt(s.cx, s.cy, rMid, iDegEnd);
                    body += paintIconMarkup(icoEnd, ipEnd.x - icoSz / 2, ipEnd.y - icoSz / 2, icoSz, ink);
                    txtRightDeg -= dirSign * (icoSpanDeg * 0.95);
                  }

                  // Visual "above" vs "below" radii (accounting for lower-half flip so Main Label is always visually ABOVE Sub-Label!)
                  const rVisualTop = isSlider
                    ? (isLowerArc ? (s.rIn + ringThick * 0.28) : (s.rIn + ringThick * 0.49))
                    : (isLowerArc ? (s.rIn + ringThick * 0.34) : (s.rIn + ringThick * 0.66));
                  const rVisualBot = isSlider
                    ? (isLowerArc ? (s.rIn + ringThick * 0.57) : (s.rIn + ringThick * 0.21))
                    : (isLowerArc ? (s.rIn + ringThick * 0.69) : (s.rIn + ringThick * 0.31));
                  const mainR = subStr ? rVisualTop : (isSlider ? (isLowerArc ? s.rIn + ringThick * 0.42 : s.rIn + ringThick * 0.43) : rMid);
                  const baseMainFs = Math.max(4.0, Math.min(6.4, ringThick * (subStr ? 0.31 : 0.36))) * pf.scale;
                  emitSubArcText('lbl', mainR, txtLeftDeg, txtRightDeg, lblStr, baseMainFs, 3.0, '800', ink, pf.stack);
                  if (subStr && ringThick >= 12.5) {
                    const baseSubFs = Math.max(3.1, Math.min(4.5, ringThick * 0.23)) * pf.scale;
                    emitSubArcText('sub', rVisualBot, txtLeftDeg, txtRightDeg, subStr, baseSubFs, 2.7, '700', segSubInk, pf.stack);
                  }
                } else {
                  // RADIAL ('top', 'bottom', or 'none' text-only): Visually upright order with wide separation so zero overlap!
                  const rVisHigh = isLowerArc ? (s.rIn + ringThick * 0.24) : (s.rIn + ringThick * 0.77);
                  const rVisMid  = s.rIn + ringThick * 0.50;
                  const rVisLow  = isLowerArc ? (s.rIn + ringThick * 0.77) : (s.rIn + ringThick * 0.24);

                  if (hasIco && iconPos === 'top') {
                    const rIco = isLowerArc ? (s.rIn + ringThick * 0.30) : (s.rIn + ringThick * 0.72);
                    const ip = polarPt(s.cx, s.cy, rIco, midDeg);
                    const isz = Math.max(4.5, Math.min(6.6, ringThick * 0.32));
                    body += paintIconMarkup(ico, ip.x - isz / 2, ip.y - isz / 2, isz, ink);
                    const hasSubRoom = Boolean(subStr && ringThick >= 19.5 && physArcLen >= 38);
                    const lblR = hasSubRoom
                      ? (isLowerArc ? s.rIn + ringThick * 0.56 : s.rIn + ringThick * 0.44)
                      : (isLowerArc ? s.rIn + ringThick * 0.68 : s.rIn + ringThick * 0.32);
                    emitSubArcText('lbl', lblR, readLeftDeg, readRightDeg, lblStr, Math.min(5.4, ringThick * 0.26) * pf.scale, 2.9, '800', ink, pf.stack);
                    if (hasSubRoom) {
                      emitSubArcText('sub', rVisLow, readLeftDeg, readRightDeg, subStr, Math.min(3.9, ringThick * 0.19) * pf.scale, 2.5, '700', segSubInk, pf.stack);
                    }
                  } else if (hasIco && iconPos === 'bottom') {
                    const ip = polarPt(s.cx, s.cy, rVisLow, midDeg);
                    const isz = Math.max(4.4, Math.min(6.4, ringThick * 0.33));
                    body += paintIconMarkup(ico, ip.x - isz / 2, ip.y - isz / 2, isz, ink);
                    const lblR = subStr ? rVisHigh : rVisHigh;
                    emitSubArcText('lbl', lblR, readLeftDeg, readRightDeg, lblStr, Math.min(5.6, ringThick * 0.27) * pf.scale, 2.9, '800', ink, pf.stack);
                    if (subStr && ringThick >= 16) {
                      emitSubArcText('sub', rVisMid, readLeftDeg, readRightDeg, subStr, Math.min(4.0, ringThick * 0.20) * pf.scale, 2.6, '700', segSubInk, pf.stack);
                    }
                  } else {
                    // Text Only ('none')
                    const mainR = subStr
                      ? (isSlider ? (isLowerArc ? s.rIn + ringThick * 0.28 : s.rIn + ringThick * 0.49) : (isLowerArc ? s.rIn + ringThick * 0.35 : s.rIn + ringThick * 0.65))
                      : (isSlider ? (isLowerArc ? s.rIn + ringThick * 0.42 : s.rIn + ringThick * 0.43) : rVisMid);
                    const subR  = isSlider ? (isLowerArc ? s.rIn + ringThick * 0.57 : s.rIn + ringThick * 0.21) : (isLowerArc ? s.rIn + ringThick * 0.68 : s.rIn + ringThick * 0.32);
                    emitSubArcText('lbl', mainR, readLeftDeg, readRightDeg, lblStr, Math.min(6.4, ringThick * 0.35) * pf.scale, 3.1, '800', ink, pf.stack);
                    if (subStr) {
                      emitSubArcText('sub', subR, readLeftDeg, readRightDeg, subStr, Math.min(4.5, ringThick * 0.24) * pf.scale, 2.7, '700', segSubInk, pf.stack);
                    }
                  }
                }

                // Configurable slider track (dot pitch + end arrows) along outer rim
                if (isSlider) {
                  const trkR = s.rIn + ringThick * 0.88;
                  body += renderSliderTrackMarkup({
                    kind: 'arc', cx: s.cx, cy: s.cy, r: trkR, sDeg, eDeg,
                    pitch: cfg.sliderPitch ?? facia.sliderPitch ?? 2.2,
                    arrows: cfg.sliderArrows || facia.sliderArrows || 'chevron',
                    color: darkPreview ? (isLumSeg ? LUM_INK : DIM_NIGHT_INK) : mlrsResolveSliderTrackAutoColor({ cfg, facia, pc, col, bgImg, hasGfx: hasSegGfx, isRing: true, segIdx: i }), withHalo: Boolean(!darkPreview && (bgImg || hasSegGfx)),
                    sMin, sMax
                  });
                }
              } else {
                const mp = polarPt(s.cx, s.cy, (s.rIn + s.rOut) / 2, midDeg);
                if (hasIco) {
                  const isz = Math.max(5.5, Math.min(8.5, ringThick * 0.56));
                  body += paintIconMarkup(ico, mp.x - isz / 2, mp.y - isz / 2, isz, ink);
                } else if (lblStr) {
                  const arcW = Math.max(8, ((arcSpan * Math.PI) / 180) * ((s.rIn + s.rOut) / 2));
                  const cFit = fitText(lblStr, arcW, Math.max(4.0, Math.min(6.4, ringThick * 0.40)) * pf.scale, 2.2, pf.charFactor);
                  const cLns = (cFit.lines && cFit.lines.length) ? cFit.lines : [lblStr];
                  const totCH = cLns.length * cFit.fs * 1.08;
                  let cyT = mp.y - totCH / 2;
                  cLns.forEach((ln) => {
                    body += `<text x="${mp.x.toFixed(2)}" y="${(cyT + cFit.fs * 0.82).toFixed(2)}" text-anchor="middle" font-family="${escXml(pf.stack)}" font-size="${cFit.fs.toFixed(2)}" font-weight="800" fill="${ink}" pointer-events="none">${escXml(ln)}</text>`;
                    cyT += cFit.fs * 1.08;
                  });
                }
              }
            }
          }
          return;
        }

        // Continuous Ring (not segmented)
        const cfg = pads[s.key] || {};
        const pc = padColors(cfg, true);
        const rMid = (s.rIn + s.rOut) / 2, rw = s.rOut - s.rIn;
        if (pc.st === 'blank') {
          if (facia.showUnusedSlots === false) return;
          if (showStencilSlots) body += `<circle class="mbx-hit" data-act="hue" data-pad-key="${s.key}" data-blanked="1" cx="${s.cx}" cy="${s.cy}" r="${rMid}" fill="none" stroke="${col.padStroke}" stroke-width="${rw}" stroke-dasharray="2 3" opacity="0.3" style="cursor:pointer"/>`;
          return;
        }
        if (darkPreview) {
          const glowR = pc.glowFilter || '';
          body += `<circle cx="${s.cx}" cy="${s.cy}" r="${s.rOut}" fill="none" stroke="${pc.stroke}" stroke-width="1.1"${glowR}/>`;
          body += `<circle cx="${s.cx}" cy="${s.cy}" r="${s.rIn}" fill="none" stroke="${pc.stroke}" stroke-width="1.1"${glowR}/>`;
          body += `<circle cx="${s.cx}" cy="${s.cy}" r="${rMid}" fill="none" stroke="${pc.lum ? LUM_INK : DIM_NIGHT_INK}" stroke-width="1.4" stroke-dasharray="2.4 3.0" opacity="0.85"${glowR} pointer-events="none"/>`;
          body += `<circle class="mbx-hit" data-act="hue" data-pad-key="${s.key}" data-rin="${s.rIn}" data-rout="${s.rOut}" cx="${s.cx}" cy="${s.cy}" r="${rMid}" fill="none" stroke="transparent" stroke-width="${rw}" pointer-events="stroke" style="cursor:pointer"/>`;
        } else if (isMono || facia.sliderStyle === 'mono_ticks' || facia.sliderStyle === 'minimal') {
          body += `<circle cx="${s.cx}" cy="${s.cy}" r="${s.rOut}" fill="none" stroke="${col.padStroke}" stroke-width="0.9"/>`;
          body += `<circle cx="${s.cx}" cy="${s.cy}" r="${s.rIn}" fill="none" stroke="${col.padStroke}" stroke-width="0.9"/>`;
          body += `<circle class="mbx-hit" data-act="hue" data-pad-key="${s.key}" cx="${s.cx}" cy="${s.cy}" r="${rMid}" fill="none" stroke="${col.ink}" stroke-width="${facia.sliderStyle === 'minimal' ? 1.5 : rw * 0.55}" ${facia.sliderStyle === 'mono_ticks' ? 'stroke-dasharray="2.2 3.2"' : ''} opacity="${facia.sliderStyle === 'minimal' ? 0.5 : 0.75}" style="cursor:pointer"/>`;
          body += `<circle class="mbx-hit" data-act="hue" data-pad-key="${s.key}" data-rin="${s.rIn}" data-rout="${s.rOut}" cx="${s.cx}" cy="${s.cy}" r="${rMid}" fill="none" stroke="transparent" stroke-width="${rw}" pointer-events="stroke" style="cursor:pointer"/>`;
        } else {
          body += colorRing(s.cx, s.cy, rMid, rw, `data-act="hue" data-pad-key="${s.key}"`);
        }
        if (selKey === s.key) body += `<circle cx="${s.cx}" cy="${s.cy}" r="${s.rOut + 2}" fill="none" stroke="${col.accent}" stroke-width="1.8" stroke-dasharray="3 1.5" pointer-events="none"/>`;
        return;
      }

      if (s.type === 'vbar' || s.type === 'hbar') {
        const vert = s.type === 'vbar';
        if (isSeg) {
          const pref = s.surf === 'hue_ring' ? 'hue_seg_' : s.surf === 'cct_bar' ? 'cct_seg_' : s.surf === 'sat_bar' ? 'sat_seg_' : 'bri_seg_';
          const maxN = s.surf === 'hue_ring' ? 8 : 6;
          const n = Math.min(maxN, Math.max(2, Number(surfCfg.segments || 4)));
          const gap = 2.0;
          for (let i = 0; i < n; i++) {
            const sKey = `${pref}${i + 1}`;
            const cfg = pads[sKey] || {};
            const pc = padColors(cfg, true);
            const idx = vert ? (n - 1 - i) : i;
            const rx = vert ? s.x : s.x + idx * ((s.w + gap) / n);
            const ry = vert ? s.y + idx * ((s.h + gap) / n) : s.y;
            const rw = vert ? s.w : (s.w - gap * (n - 1)) / n;
            const rh = vert ? (s.h - gap * (n - 1)) / n : s.h;
            const isSelected = selKey === sKey;
            const hasBarSegGfx = Boolean(!darkPreview && cfg && cfg.sliderGraphic && cfg.sliderGraphic !== 'none');
            const barTransBg = Boolean(!darkPreview && bgImg && cfg.style !== 'dark_pill' && cfg.style !== 'light_pill');
            if (hasBarSegGfx && pc.st !== 'blank') {
              body += `<rect x="${rx.toFixed(2)}" y="${ry.toFixed(2)}" width="${rw.toFixed(2)}" height="${rh.toFixed(2)}" rx="${Math.min(rw, rh, 6) / 2}" fill="${col.padFill}" pointer-events="none"/>`;
              body += renderSliderGraphicOverlay({ shape: 'rect', uid: `${u}_bsg_${s.key}_${i}`, graphic: cfg.sliderGraphic, x: rx, y: ry, w: rw, h: rh, vert, sMin: cfg.sliderMin ?? 0, sMax: cfg.sliderMax ?? 100 });
            }
            body += `<rect class="mbx-seg-hit" data-seg-act="${sKey}" data-pad-key="${sKey}" ${pc.st === 'blank' ? 'data-blanked="1"' : ''} x="${rx.toFixed(2)}" y="${ry.toFixed(2)}" width="${rw.toFixed(2)}" height="${rh.toFixed(2)}" rx="4" fill="${(barTransBg || hasBarSegGfx) ? 'rgba(0,0,0,0.001)' : pc.fill}" pointer-events="all" stroke="${isSelected ? col.accent : ((barTransBg || hasBarSegGfx) ? 'rgba(255,255,255,0.65)' : pc.stroke)}" stroke-width="${isSelected ? 1.9 : 1.0}" ${pc.dash ? `stroke-dasharray="${pc.dash}"` : ''}${pc.glowFilter || ''} style="cursor:pointer"/>`;
            const defL = (surfCfg.labels && surfCfg.labels[i]) || `${i + 1}`;
            if (pc.st !== 'blank') {
              const barInk = (cfg && cfg.color) || col.ink;
              const isBarSlider = Boolean(cfg && cfg.segmentMode === 'slider');
              const iconOnBottom = (cfg && cfg.iconPos) === 'bottom';
              // Reserve 3.2mm at the edge opposite the icon for the dashed linear slider track
              const glyphCy = isBarSlider ? (iconOnBottom ? (ry + rh / 2 + 1.4) : (ry + rh / 2 - 1.4)) : (ry + rh / 2);
              const glyphH = isBarSlider ? Math.max(8, rh - 3.2) : rh;
              body += drawGlyphContent(rx + rw / 2, glyphCy, rw, glyphH, hasBarSegGfx && !cfg.color ? Object.assign({ color: '#ffffff', style: 'minimal' }, cfg) : ((barTransBg && bgImg && /^sunflower/.test(String(bgImg.presetId || ''))) ? Object.assign({ color: '#0f172a', style: 'minimal' }, cfg, { color: cfg.color || '#0f172a' }) : cfg), defL, '');
              if (isBarSlider) {
                const trkCol = darkPreview ? (isSlotLum(cfg) ? LUM_INK : DIM_NIGHT_INK) : mlrsResolveSliderTrackAutoColor({ cfg, facia, pc, col, bgImg, hasGfx: hasBarSegGfx, isRing: false, isSegBar: true, segIdx: i });
                const sMinB = Number(cfg.sliderMin ?? 0), sMaxB = Number(cfg.sliderMax ?? 100);
                const pitchB = cfg.sliderPitch ?? facia.sliderPitch ?? 2.2;
                const arrowsB = cfg.sliderArrows || facia.sliderArrows || 'chevron';
                if (vert && rw < rh * 0.75) {
                  const trkX = rx + rw - 2.5;
                  body += renderSliderTrackMarkup({ kind: 'line', x1: trkX, y1: ry + rh - 3.2, x2: trkX, y2: ry + 3.2, pitch: pitchB, arrows: arrowsB, color: trkCol, sMin: sMinB, sMax: sMaxB });
                } else {
                  const trkY = iconOnBottom ? (ry + 2.7) : (ry + rh - 2.7);
                  body += renderSliderTrackMarkup({ kind: 'line', x1: rx + 3.0, y1: trkY, x2: rx + rw - 3.0, y2: trkY, pitch: pitchB, arrows: arrowsB, color: trkCol, sMin: sMinB, sMax: sMaxB });
                }
              }
            }
          }
          return;
        }

        // Continuous Bar (not segmented) — supports full Stencil Slider customisation (arrows, dot pitch, text, dual icons & luminous glow!)
        const cfg = pads[s.key] || {};
        const pc = padColors(cfg, true);
        if (pc.st === 'blank') {
          if (facia.showUnusedSlots === false) return;
          if (showStencilSlots) body += `<rect class="mbx-hit" data-act="${s.act}" data-pad-key="${s.key}" data-blanked="1" x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" rx="${Math.min(s.w, s.h) / 2}" fill="none" stroke="${col.padStroke}" stroke-dasharray="2 2" opacity="0.35" style="cursor:pointer"/>`;
          return;
        }
        const forceFactory = cfg.sliderArrows === 'factory';
        const hasCustomLook = !forceFactory && Boolean(
          cfg.customTrack || cfg.sliderArrows || cfg.sliderTrackColor || (cfg.sliderGraphic && cfg.sliderGraphic !== 'none') || cfg.sliderPitch !== undefined ||
          cfg.label !== undefined || cfg.sublabel !== undefined ||
          (cfg.icon && cfg.icon !== 'none') || (cfg.iconEnd && cfg.iconEnd !== 'none') ||
          cfg.style || isMono || darkPreview || pc.lum
        );
        if (!hasCustomLook && !isMono && !darkPreview && facia.sliderStyle !== 'mono_ticks' && facia.sliderStyle !== 'minimal' && vert && (s.act === 'saturation' || s.act === 'brightness')) {
          if (s.act === 'saturation') {
            body += vSatPill2D(s.x, s.y, s.w, s.h, u, col.padStroke).replace('class="mbx-hit" data-act="saturation"', `class="mbx-hit" data-act="saturation" data-pad-key="${s.key}"`);
          } else {
            body += blueBriPillV(s.x, s.y, s.w, s.h).replace('class="mbx-hit" data-act="brightness"', `class="mbx-hit" data-act="brightness" data-pad-key="${s.key}"`);
          }
          if (selKey === s.key) body += selRingRect(s.x, s.y, s.w, s.h, Math.min(6, s.w / 2));
          return;
        }
        let gradFill = pc.fill;
        if (!hasCustomLook && !isMono && facia.sliderStyle !== 'mono_ticks' && facia.sliderStyle !== 'minimal') {
          if (s.act === 'hue') gradFill = `url(#st_rgb_${u})`;
          else if (s.act === 'kelvin' || s.act === 'saturation') gradFill = vert ? `url(#st_cct_v_${u})` : `url(#st_cct_${u})`;
          else gradFill = vert ? `url(#st_bri_v_${u})` : `url(#st_bri_h_${u})`;
        } else if (forceFactory && darkPreview) {
          gradFill = pc.fill;
        }
        const rad = Math.min(6, Math.min(s.w, s.h) / 2);
        const glowBar = pc.glowFilter || '';
        const barStroke = selKey === s.key ? col.accent : pc.stroke;
        const hasContGfx = Boolean(!darkPreview && cfg && cfg.sliderGraphic && cfg.sliderGraphic !== 'none');
        if (hasContGfx) {
          body += renderSliderGraphicOverlay({ shape: 'rect', uid: `${u}_cbg_${s.key}`, graphic: cfg.sliderGraphic, x: s.x, y: s.y, w: s.w, h: s.h, vert, sMin: cfg.sliderMin ?? 0, sMax: cfg.sliderMax ?? 100 });
        }
        body += `<rect class="mbx-hit" data-act="${s.act}" data-bar-mode="${s.act === 'hue' ? 'rgb' : ((s.act === 'kelvin' || s.act === 'saturation') ? 'cct' : 'bri')}" ${s.zone !== undefined ? `data-zone="${s.zone}"` : ''} data-pad-key="${s.key}" x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" rx="${rad}" fill="${hasContGfx ? 'rgba(0,0,0,0.001)' : gradFill}" pointer-events="all" stroke="${barStroke}" stroke-width="${selKey === s.key ? 1.9 : 1.0}" ${pc.dash ? `stroke-dasharray="${pc.dash}"` : ''} opacity="${pc.op}"${glowBar} style="cursor:pointer"/>`;
        if (vert && (cfg.topCapLabel || cfg.bottomCapLabel)) {
          const capInk = darkPreview ? (pc.lum ? LUM_CORE : DIM_NIGHT_INK) : ((cfg && cfg.color) || col.subInk);
          const capGlow = (darkPreview && pc.gs && pc.gs.iconLum) ? (pc.glowFilter || '') : '';
          if (cfg.topCapLabel) body += `<text x="${(s.x + s.w / 2).toFixed(1)}" y="${(s.y - 2.2).toFixed(1)}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="3.6" font-weight="800" fill="${capInk}"${capGlow} pointer-events="none">${escXml(String(cfg.topCapLabel).slice(0, 8))}</text>`;
          if (cfg.bottomCapLabel) body += `<text x="${(s.x + s.w / 2).toFixed(1)}" y="${(s.y + s.h + 4.4).toFixed(1)}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="3.6" font-weight="800" fill="${capInk}"${capGlow} pointer-events="none">${escXml(String(cfg.bottomCapLabel).slice(0, 8))}</text>`;
        }

        if (hasCustomLook) {
          const trkCol = darkPreview ? (pc.lum ? LUM_INK : DIM_NIGHT_INK) : mlrsResolveSliderTrackAutoColor({ cfg, facia, pc, col, bgImg, hasGfx: hasContGfx, isRing: false, isSegBar: false, segIdx: 0 });
          const inkV = darkPreview ? (pc.lum ? LUM_CORE : DIM_NIGHT_INK) : ((cfg && cfg.color) || col.ink);
          const subInkV = darkPreview ? (pc.lum ? LUM_INK : DIM_NIGHT_INK) : col.subInk;
          const pitchU = cfg.sliderPitch ?? facia.sliderPitch ?? 2.2;
          const arrowsU = (cfg.sliderArrows && cfg.sliderArrows !== 'factory') ? cfg.sliderArrows : (facia.sliderArrows || 'chevron');
          const sMinU = Number(cfg.sliderMin ?? 0), sMaxU = Number(cfg.sliderMax ?? 100);
          const glowTxt = (darkPreview && pc.lum) ? ` filter="url(#glow_${u})"` : '';

          if (vert) {
            const hasTextOrIco = Boolean(cfg.label !== undefined || cfg.sublabel !== undefined || (cfg.icon && cfg.icon !== 'none') || (cfg.iconEnd && cfg.iconEnd !== 'none'));
            const trkX = hasTextOrIco ? (s.x + s.w - 2.7) : (s.x + s.w / 2);
            body += renderSliderTrackMarkup({ kind: 'line', x1: trkX, y1: s.y + s.h - 3.8, x2: trkX, y2: s.y + 3.8, pitch: pitchU, arrows: arrowsU, color: trkCol, sMin: sMinU, sMax: sMaxU });

            if (hasTextOrIco) {
              const rawPosU = cfg.iconPos || 'both';
              const topIcoKey = (rawPosU === 'both') ? (cfg.iconEnd || cfg.icon || 'sun') : ((rawPosU === 'top' || rawPosU === 'right') ? (cfg.icon || 'none') : 'none');
              const botIcoKey = (rawPosU === 'both') ? (cfg.icon || 'moon') : ((rawPosU === 'bottom' || rawPosU === 'left') ? (cfg.icon || 'none') : 'none');
              const icoTop = FACIA_ICONS[topIcoKey], icoBot = FACIA_ICONS[botIcoKey];
              const iszV = Math.max(4.6, Math.min(7.6, (s.w - 3.2) * 0.62));
              const cxV = s.x + (s.w - 3.2) / 2;
              let gInner = '';
              if (icoTop && icoTop.svg) {
                gInner += `<g transform="translate(${(cxV - iszV / 2).toFixed(2)},${(s.y + 5.0).toFixed(2)}) scale(${(iszV / 24).toFixed(4)})" pointer-events="none">${icoTop.svg.replace(/currentColor/g, inkV)}</g>`;
              }
              if (icoBot && icoBot.svg) {
                gInner += `<g transform="translate(${(cxV - iszV / 2).toFixed(2)},${(s.y + s.h - iszV - 5.0).toFixed(2)}) scale(${(iszV / 24).toFixed(4)})" pointer-events="none">${icoBot.svg.replace(/currentColor/g, inkV)}</g>`;
              }
              const vLbl = cfg.label !== undefined ? String(cfg.label).trim() : '';
              const vSub = cfg.sublabel !== undefined ? String(cfg.sublabel).trim() : (vLbl ? `${sMinU}\u2192${sMaxU}%` : '');
              const pfV = resolvePadFont(cfg);
              const availRotW = Math.max(14, s.h - (icoTop && icoTop.svg ? iszV + 7 : 5) - (icoBot && icoBot.svg ? iszV + 7 : 5));
              const cyV = s.y + s.h / 2;
              if (vLbl) {
                const fitL = fitText(vLbl, availRotW, Math.min(5.5, (s.w - 3.5) * 0.46) * pfV.scale, 2.9, pfV.charFactor);
                const xOff = vSub ? (cxV - 1.5) : cxV;
                gInner += `<text transform="translate(${xOff.toFixed(2)},${cyV.toFixed(2)}) rotate(-90)" text-anchor="middle" dy="0.34em" font-family="${escXml(pfV.stack)}" font-size="${fitL.fs.toFixed(2)}" font-weight="800" fill="${inkV}" pointer-events="none">${escXml(fitL.text)}</text>`;
              }
              if (vSub && s.w >= 12) {
                const fitS = fitText(vSub, availRotW, Math.min(3.9, (s.w - 3.5) * 0.33) * pfV.scale, 2.5, pfV.charFactor);
                gInner += `<text transform="translate(${(cxV + 2.4).toFixed(2)},${cyV.toFixed(2)}) rotate(-90)" text-anchor="middle" dy="0.34em" font-family="${escXml(pfV.stack)}" font-size="${fitS.fs.toFixed(2)}" font-weight="700" fill="${subInkV}" pointer-events="none">${escXml(fitS.text)}</text>`;
              }
              body += glowTxt ? `<g${glowTxt}>${gInner}</g>` : gInner;
            }
          } else {
            const trkY = s.y + s.h - 2.6;
            body += renderSliderTrackMarkup({ kind: 'line', x1: s.x + 3.8, y1: trkY, x2: s.x + s.w - 3.8, y2: trkY, pitch: pitchU, arrows: arrowsU, color: trkCol, sMin: sMinU, sMax: sMaxU });
            if (cfg.label !== undefined || cfg.sublabel !== undefined || (cfg.icon && cfg.icon !== 'none') || (cfg.iconEnd && cfg.iconEnd !== 'none')) {
              body += drawGlyphContent(s.x + s.w / 2, s.y + (s.h - 2.6) / 2, s.w, s.h - 2.8, Object.assign({ segmentMode: 'slider' }, cfg), '', '');
            }
          }
        } else {
          const steps = 6;
          const tickCol = darkPreview ? (pc.lum ? LUM_INK : DIM_NIGHT_INK) : (isMono ? col.ink : '#ffffff');
          for (let t = 1; t < steps; t++) {
            if (vert) {
              const ty = s.y + (t * s.h) / steps;
              body += `<line x1="${s.x + 3}" y1="${ty.toFixed(1)}" x2="${s.x + s.w - 3}" y2="${ty.toFixed(1)}" stroke="${tickCol}" stroke-opacity="0.6" stroke-width="0.8" pointer-events="none"/>`;
            } else {
              const tx = s.x + (t * s.w) / steps;
              body += `<line x1="${tx.toFixed(1)}" y1="${s.y + 3}" x2="${tx.toFixed(1)}" y2="${s.y + s.h - 3}" stroke="${tickCol}" stroke-opacity="0.6" stroke-width="0.8" pointer-events="none"/>`;
            }
          }
        }
        if (selKey === s.key) body += selRingRect(s.x, s.y, s.w, s.h, rad);
        return;
      }

      if (s.type === 'circle') {
        const cfg = pads[s.key] || {};
        const pc = padColors(cfg, false);
        const zAttr = (s.zone !== undefined && s.zone !== null) ? `data-zone="${s.zone}"` : '';
        const glowAttrC = pc.glowFilter || '';
        body += `<circle class="mbx-hit" data-act="${s.act}" ${zAttr} data-pad-key="${s.key}" ${pc.st === 'blank' ? 'data-blanked="1"' : ''} cx="${s.cx}" cy="${s.cy}" r="${s.r}" fill="${pc.fill}" stroke="${selKey === s.key ? col.accent : pc.stroke}" stroke-width="${selKey === s.key ? 1.9 : 1.0}" ${pc.dash ? `stroke-dasharray="${pc.dash}"` : ''} opacity="${pc.op}"${glowAttrC} style="cursor:pointer"/>`;
        if (pc.st !== 'blank') {
          body += drawGlyphContent(s.cx, s.cy, s.r * 1.85, s.r * 1.85, cfg, s.label, s.sublabel || '');
        } else if (showStencilSlots && selKey === s.key) {
          body += drawGlyphContent(s.cx, s.cy, s.r * 1.8, s.r * 1.8, { label: 'MASK' }, 'MASK', '');
        }
        return;
      }

      if (s.type === 'rocker') {
        // Vertical Zone Rocker: Top = zone_on, Center = room icon + label, Bottom = zone_off
        const cfg = pads[s.key] || {};
        const pc = padColors(cfg);
        const z = s.zone ?? 1;
        const glowRocker = pc.glowFilter || '';
        const pipInk = darkPreview ? (pc.lum ? LUM_INK : DIM_NIGHT_INK) : col.subInk;
        body += `<g data-pad-key="${s.key}">
          <rect x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" rx="${s.rx || 5}" fill="${pc.fill}" stroke="${selKey === s.key ? col.accent : pc.stroke}" stroke-width="${selKey === s.key ? 1.9 : 1.0}" ${pc.dash ? `stroke-dasharray="${pc.dash}"` : ''} opacity="${pc.op}"${glowRocker}/>`;
        if (pc.st !== 'blank') {
          body += `<line x1="${(s.x + s.w / 2).toFixed(1)}" y1="${(s.y + 4.5).toFixed(1)}" x2="${(s.x + s.w / 2).toFixed(1)}" y2="${(s.y + 9).toFixed(1)}" stroke="${pipInk}" stroke-width="1.2" stroke-linecap="round" pointer-events="none"/>`;
          body += `<circle cx="${(s.x + s.w / 2).toFixed(1)}" cy="${(s.y + s.h - 6.8).toFixed(1)}" r="2.3" fill="none" stroke="${pipInk}" stroke-width="1.0" pointer-events="none"/>`;
          body += drawGlyphContent(s.x + s.w / 2, s.y + s.h / 2, s.w * 0.92, s.h * 0.56, cfg, s.label, s.sublabel || '');
        }
        body += `<rect class="mbx-hit" data-act="zone_on" data-zone="${z}" data-pad-key="${s.key}" ${pc.st === 'blank' ? 'data-blanked="1"' : ''} x="${s.x}" y="${s.y}" width="${s.w}" height="${(s.h * 0.5).toFixed(1)}" fill="transparent" style="cursor:pointer"/>`;
        body += `<rect class="mbx-hit" data-act="zone_off" data-zone="${z}" data-pad-key="${s.key}" ${pc.st === 'blank' ? 'data-blanked="1"' : ''} x="${s.x}" y="${(s.y + s.h * 0.5).toFixed(1)}" width="${s.w}" height="${(s.h * 0.5).toFixed(1)}" fill="transparent" style="cursor:pointer"/>
        </g>`;
        return;
      }

      // Standard Rectangular Capacitive Button
      const cfg = pads[s.key] || {};
      const pc = padColors(cfg);
      const zAttr = (s.zone !== undefined && s.zone !== null) ? `data-zone="${s.zone}"` : '';
      const vAttr = (s.val !== undefined && s.val !== null) ? `data-val="${s.val}"` : '';
      const glowRect = pc.glowFilter || '';
      body += `<rect class="mbx-hit" data-act="${s.act}" ${zAttr} ${vAttr} data-pad-key="${s.key}" ${pc.st === 'blank' ? 'data-blanked="1"' : ''} x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" rx="${s.rx || 4}" fill="${pc.fill}" stroke="${selKey === s.key ? col.accent : pc.stroke}" stroke-width="${selKey === s.key ? 1.9 : 1.0}" ${pc.dash ? `stroke-dasharray="${pc.dash}"` : ''} opacity="${pc.op}"${glowRect} style="cursor:pointer"/>`;
      if (pc.st !== 'blank') {
        body += drawGlyphContent(s.x + s.w / 2, s.y + s.h / 2, s.w, s.h, cfg, s.label, s.sublabel || '');
      }
    });

    // Mode A / Mode B matte-vinyl silent-zone mask plates on B8 (B3 has transmitting rockers per B_SERIES.pdf p.6)
    const _panelMode = (facia && facia.panelMode) || '';
    const _actRooms = Number((facia && facia.activeRoomCount) || 0);
    if (!o.xrayPeel && m.layout === 'b8') {
      const isDarkFace = (m.finish === 'black') || /black/i.test(String(facia.theme || ''));
      const mFill = darkPreview ? '#0f172a' : (isDarkFace ? '#111827' : '#f1f5f9');
      const mStroke = darkPreview ? '#334155' : (isDarkFace ? '#334155' : '#cbd5e1');
      const mInk = darkPreview ? '#94a3b8' : (isDarkFace ? '#cbd5e1' : '#334155');
      if (m.layout === 'b8' && _panelMode === 'dedicated_panel') {
        body += `<g data-masked-silent-deck="1" pointer-events="none">
          <rect x="20" y="171" width="150" height="28" rx="14" fill="${mFill}" stroke="${mStroke}" stroke-width="0.9"/>
          <rect x="51" y="202.5" width="119" height="28" rx="14" fill="${mFill}" stroke="${mStroke}" stroke-width="0.9"/>
          <text x="95" y="183.5" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="4.6" font-weight="800" letter-spacing="0.35" fill="${mInk}">DEDICATED PANEL · ZONES 0–8</text>
          <text x="95" y="191.0" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="3.6" font-weight="700" fill="${mInk}" opacity="0.78">Silent latch pads masked under matte vinyl</text>
          <text x="110.5" y="217.5" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="3.9" font-weight="700" fill="${mInk}" opacity="0.78">60S PAD EXPOSED · Z5–8 MASKED</text>
        </g>`;
      } else if (m.layout === 'b8' && _panelMode === 'room_switcher' && _actRooms >= 2 && _actRooms < 8) {
        let unusedSvg = '';
        bp.slots.forEach((sl) => {
          if (sl.zone !== undefined && sl.zone !== null && sl.zone > _actRooms) {
            unusedSvg += `<circle cx="${sl.cx}" cy="${sl.cy}" r="${(sl.r + 0.8).toFixed(1)}" fill="${mFill}" stroke="${mStroke}" stroke-width="0.8" stroke-dasharray="1.8 1.5"/>`;
          }
        });
        if (unusedSvg) body += `<g data-masked-unused-zones="1" pointer-events="none">${unusedSvg}</g>`;
      }
    }

    // 3-Tier Partial Stencil Die-Cut Overlay (Wall-Dock Collars & Mechanical Cutouts)
    const _stTier = getStencilSupportTier(Object.assign({}, m, { facia }));
    if (_stTier === 'partial') {
      const _pz = getPartialStencilZones(Object.assign({}, m, { facia }));
      const _cutSet = new Set(_pz.cutouts || []);
      let _pSvg = '';
      if (bp && Array.isArray(bp.slots) && bp.slots.length) {
        bp.slots.forEach((sl) => {
          const padCfg = pads[sl.key] || {};
          const isCut = _cutSet.has(sl.key) || padCfg.stencilPrintable === false || (_pz.slotMasks && _pz.slotMasks[sl.key] === 'cutout');
          if (isCut) {
            if (sl.type === 'circle') {
              _pSvg += `<circle data-stencil-cutout="1" data-pad-key="${sl.key}" cx="${sl.cx}" cy="${sl.cy}" r="${(sl.r + 0.8).toFixed(1)}" fill="rgba(255,255,255,0.01)" stroke="#d97706" stroke-width="1.3" stroke-dasharray="2.4 1.8" pointer-events="none"/>`;
            } else if (sl.x !== undefined && sl.w !== undefined) {
              _pSvg += `<rect data-stencil-cutout="1" data-pad-key="${sl.key}" x="${sl.x}" y="${sl.y}" width="${sl.w}" height="${sl.h}" rx="${sl.rx || 4}" fill="rgba(255,255,255,0.01)" stroke="#d97706" stroke-width="1.3" stroke-dasharray="2.4 1.8" pointer-events="none"/>`;
            }
          } else if (sl.x !== undefined && sl.w !== undefined) {
            _pSvg += `<rect data-stencil-printable="1" data-pad-key="${sl.key}" x="${sl.x}" y="${sl.y}" width="${sl.w}" height="${sl.h}" rx="${sl.rx || 4}" fill="rgba(14,165,233,0.10)" stroke="#0284c7" stroke-width="0.9" pointer-events="none"/>`;
          }
        });
      }
      if (!CAPACITIVE_LAYOUTS.has(String(m.layout || '').toLowerCase())) {
        // Wave 28: Realistic 3D Rotary Dial Composite Renderer (Day hardware composite + Night glow + Die-Cut Peel)
        const isPlate = !(m.layout === 'k2' && !m.plate) && !(m.layout === 'k3' && !m.square);
        const isZoneK0 = Boolean(m.zonesMode);
        const rKit = ['both', 'skirt_only', 'cap_only'].includes(String(facia.rotaryKit || '')) ? String(facia.rotaryKit) : 'both';
        const rMode = ['dimmer', 'compass', 'clutch'].includes(String(facia.rotaryMode || '')) ? String(facia.rotaryMode) : 'dimmer';
        const peelPctVal = Number(o.peelPct || 0);
        const showDieCut = Boolean(o.stencilMode || peelPctVal > 15);
        const skirtPrinted = (rKit === 'both' || rKit === 'skirt_only');
        const capPrinted = (rKit === 'both' || rKit === 'cap_only');
        const thPresetId = String((facia.bgImage && facia.bgImage.presetId) || '');
        const dynTh = STENCIL_DYNAMIC_THEMES.find(t => t.id === thPresetId) || null;
        const isDarkBody = darkPreview || m.finish === 'black' || /black|charcoal|matte/i.test(String(facia.theme || ''));
        const plateFill = darkPreview
          ? '#07111d'
          : (skirtPrinted && dynTh ? dynTh.bg : (isDarkBody ? '#181c24' : '#e8edf3'));
        const plateEdge = darkPreview
          ? (isBdrLum ? LUM_INK : '#1e293b')
          : (skirtPrinted && dynTh ? dynTh.accent : (isDarkBody ? '#334155' : '#cbd5e1'));
        const skirtInk = darkPreview
          ? (isHdrLum ? LUM_CORE : '#94a3b8')
          : (skirtPrinted && dynTh ? dynTh.ink : (isDarkBody ? '#e2e8f0' : '#0f172a'));
        const skirtSub = darkPreview
          ? (isHdrLum ? LUM_INK : DIM_NIGHT_INK)
          : (skirtPrinted && dynTh ? dynTh.accent : (isDarkBody ? '#94a3b8' : '#475569'));
        const glowAttrR = (darkPreview && (isBdrLum || isSlotLum(pads.rot_knob_cap))) ? ` filter="url(#glow_${u})"` : '';
        const rotTitle = String(facia.panelTitle || (m.id + ' ROTARY DIAL')).toUpperCase();
        const cxR = 100, cyR = 100;
        const uidR = `rot_${u}`;
        const defsR = `<defs>
          <radialGradient id="${uidR}_puck" cx="38%" cy="32%" r="68%">
            <stop offset="0%" stop-color="${isDarkBody ? '#3b4252' : '#f8fafc'}"/>
            <stop offset="58%" stop-color="${isDarkBody ? '#1f2430' : '#dce3ec'}"/>
            <stop offset="100%" stop-color="${isDarkBody ? '#0f131a' : '#9aa7b8'}"/>
          </radialGradient>
          <radialGradient id="${uidR}_cap" cx="42%" cy="35%" r="65%">
            <stop offset="0%" stop-color="${darkPreview ? '#0f2537' : (capPrinted && dynTh ? dynTh.accent2 : (isDarkBody ? '#2a3140' : '#ffffff'))}"/>
            <stop offset="100%" stop-color="${darkPreview ? '#07111d' : (capPrinted && dynTh ? dynTh.bg : (isDarkBody ? '#161b24' : '#e2e8f0'))}"/>
          </radialGradient>
          <linearGradient id="${uidR}_cct" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#f59e0b"/>
            <stop offset="52%" stop-color="#fef3c7"/>
            <stop offset="100%" stop-color="#38bdf8"/>
          </linearGradient>
          <clipPath id="${uidR}_clip">
            ${isPlate ? `<rect x="10" y="10" width="180" height="180" rx="18"/>` : `<circle cx="${cxR}" cy="${cyR}" r="88"/>`}
          </clipPath>
        </defs>`;

        // Optional subtle dynamic theme motif on the printable skirt
        let motifSvg = '';
        if (skirtPrinted && dynTh && !o.stencilMode) {
          const mOp = darkPreview ? '0.26' : '0.42';
          if (thPresetId === 'sunflower_garden') {
            let petals = '';
            for (let pi = 0; pi < 16; pi++) {
              const pa = (pi * 22.5) * Math.PI / 180;
              const px = cxR + Math.cos(pa) * 63;
              const py = cyR + Math.sin(pa) * 63;
              petals += `<ellipse cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" rx="6.5" ry="15" transform="rotate(${pi * 22.5 + 90} ${px.toFixed(1)} ${py.toFixed(1)})" fill="${dynTh.accent}" opacity="${mOp}"/>`;
            }
            motifSvg = `<g pointer-events="none" data-rotary-motif="sunflower_garden">${petals}<circle cx="${cxR}" cy="${cyR}" r="79" fill="none" stroke="${dynTh.accent2}" stroke-width="1.2" stroke-dasharray="3 3" opacity="${mOp}"/></g>`;
          } else if (thPresetId === 'industrial_cogs') {
            let teeth = '';
            for (let ti = 0; ti < 24; ti++) {
              const ta = (ti * 15) * Math.PI / 180;
              const x1 = cxR + Math.cos(ta) * 58, y1 = cyR + Math.sin(ta) * 58;
              const x2 = cxR + Math.cos(ta) * 72, y2 = cyR + Math.sin(ta) * 72;
              teeth += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${dynTh.accent}" stroke-width="3.2" stroke-linecap="butt" opacity="${mOp}"/>`;
            }
            motifSvg = `<g pointer-events="none" data-rotary-motif="industrial_cogs">${teeth}<circle cx="${cxR}" cy="${cyR}" r="74" fill="none" stroke="${dynTh.accent2}" stroke-width="1.3" opacity="${mOp}"/></g>`;
          } else {
            let dots = '';
            for (let di = 0; di < 12; di++) {
              const da = (di * 30) * Math.PI / 180;
              dots += `<circle cx="${(cxR + Math.cos(da) * 68).toFixed(1)}" cy="${(cyR + Math.sin(da) * 68).toFixed(1)}" r="${di % 3 === 0 ? 4.2 : 2.1}" fill="${di % 2 === 0 ? dynTh.accent : dynTh.accent2}" opacity="${mOp}"/>`;
            }
            motifSvg = `<g pointer-events="none" data-rotary-motif="${escXml(thPresetId)}"><circle cx="${cxR}" cy="${cyR}" r="68" fill="none" stroke="${dynTh.accent}" stroke-width="1.1" stroke-dasharray="4 4" opacity="${mOp}"/>${dots}</g>`;
          }
        }

        // Wave 30: Concentric Dual-Track Dial Graphics (Outer ○↻ No-Push Turn + Inner ⬇↻ Push & Turn)
        let ticksOuter = '';
        for (let i = 0; i <= 16; i++) {
          const ang = (135 + (i / 16) * 270) * Math.PI / 180;
          const r0 = 56.5, r1 = i % 4 === 0 ? 64.5 : 61.0;
          ticksOuter += `<line x1="${(cxR + Math.cos(ang) * r0).toFixed(1)}" y1="${(cyR + Math.sin(ang) * r0).toFixed(1)}" x2="${(cxR + Math.cos(ang) * r1).toFixed(1)}" y2="${(cyR + Math.sin(ang) * r1).toFixed(1)}" stroke="${darkPreview ? LUM_INK : skirtSub}" stroke-width="${i % 4 === 0 ? 1.8 : 1.0}" stroke-linecap="round" opacity="${i % 4 === 0 ? 0.95 : 0.68}"/>`;
        }
        const dualArcSvg = `<g pointer-events="none" data-rotary-dual-tracks="1"${glowAttrR}>
          <g data-rotary-track="free">
            <path d="M 59.0 141.0 A 58 58 0 1 1 141.0 141.0" fill="none" stroke="${darkPreview ? LUM_INK : (rMode === 'compass' ? '#38bdf8' : skirtSub)}" stroke-width="1.6" opacity="0.72"/>
            ${ticksOuter}
          </g>
          <g data-rotary-track="pushed">
            <path d="M 64.6 135.4 A 50 50 0 1 1 135.4 135.4" fill="none" stroke="url(#${uidR}_cct)" stroke-width="3.2" stroke-linecap="round" stroke-dasharray="7 4" opacity="0.94"/>
          </g>
          ${m.layout === 'k0' ? '' : `<text x="100" y="31.5" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="4.6" font-weight="800" fill="${skirtInk}">FREE TURN · PUSH &amp; TURN</text>`}
        </g>`;
        let scaleSvg = dualArcSvg;
        if (rMode === 'dimmer' && m.layout !== 'k0') {
          scaleSvg += `<g pointer-events="none" data-rotary-scale="dimmer"${glowAttrR}><text x="58" y="153" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="5.8" font-weight="800" fill="${skirtSub}">MIN</text><text x="142" y="153" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="5.8" font-weight="800" fill="${skirtInk}">MAX</text></g>`;
        } else if (rMode === 'compass') {
          scaleSvg += `<g pointer-events="none" data-rotary-scale="compass"${glowAttrR}>
            <line x1="20" y1="100" x2="180" y2="100" stroke="${darkPreview ? LUM_INK : skirtSub}" stroke-width="0.9" stroke-dasharray="3 3" opacity="0.38"/>
            <line x1="100" y1="20" x2="100" y2="180" stroke="${darkPreview ? LUM_INK : skirtSub}" stroke-width="0.9" stroke-dasharray="3 3" opacity="0.38"/>
          </g>`;
        } else {
          scaleSvg += `<g pointer-events="none" data-rotary-scale="clutch"${glowAttrR}></g>`;
        }

        // Wave 30 / 49B: Corner Pad Labels for K0/K0S vs Compass Gesture Callouts for other rotaries
        let cornerSvg = '';
        if (skirtPrinted && m.layout === 'k0') {
          if (isZoneK0) {
            const k0Corners = [
              { key: 'zone_1', def: 'Zone 1', bx: 12, by: 12 },
              { key: 'zone_2', def: 'Zone 2', bx: 128, by: 12 },
              { key: 'zone_3', def: 'Zone 3', bx: 12, by: 156 },
              { key: 'zone_4', def: 'Zone 4', bx: 128, by: 156 }
            ];
            cornerSvg = `<g data-k0-skirt-corners="1"${glowAttrR}>` + k0Corners.map((kc) => {
              const pc = pads[kc.key] || {};
              const lbl = mlrsSmartShortLabel(pc.label || kc.def, 10);
              const isSelK = selKey === kc.key;
              const icObj = pc.icon && pc.icon !== 'none' && FACIA_ICONS[pc.icon] ? FACIA_ICONS[pc.icon] : null;
              const icoSvg = (icObj && icObj.svg)
                ? `<g transform="translate(${(kc.bx + 22.5).toFixed(1)},${(kc.by + 2.5).toFixed(1)}) scale(0.58)" color="${darkPreview ? LUM_CORE : skirtInk}">${icObj.svg}</g>`
                : '';
              const strokeC = isSelK ? col.accent : (darkPreview ? LUM_INK : skirtSub);
              return `<g class="mbx-hit" data-pad-key="${kc.key}" data-act="zone" style="cursor:pointer">
                <rect x="${kc.bx}" y="${kc.by}" width="60" height="32" rx="6.5" fill="${darkPreview ? 'rgba(15,23,42,0.5)' : 'rgba(255,255,255,0.08)'}" stroke="${strokeC}" stroke-width="${isSelK ? '1.8' : '0.85'}" opacity="${isSelK ? '1' : '0.78'}"/>
                ${icoSvg}
                <text x="${kc.bx + 30}" y="${kc.by + (icoSvg ? 25.5 : 19)}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="6.9" font-weight="800" fill="${darkPreview ? LUM_CORE : skirtInk}" pointer-events="none">${escXml(lbl)}</text>
              </g>`;
            }).join('') + `</g>`;
          } else {
            // K0 4-scene corner pads + collar legend (keeps rotating knob and top LED at y=24 completely clear)
            const k0ScCorners = [
              { key: 'scene_1', def: 'Scene 1', num: '1', bx: 14, by: 14 },
              { key: 'scene_2', def: 'Scene 2', num: '2', bx: 126, by: 14 },
              { key: 'scene_3', def: 'Scene 3', num: '3', bx: 14, by: 156 },
              { key: 'scene_4', def: 'Scene 4', num: '4', bx: 126, by: 156 }
            ];
            cornerSvg = `<g data-k0-collar-legend="1" data-k0-scene-stencil="1"${glowAttrR}>` +
              `<rect data-led-indicator="1" data-led-hidden-rest="1" data-led-rest-fill="${darkPreview ? '#1f2124' : '#cbd5e1'}" data-led-rest-opacity="${darkPreview ? '0.05' : '0.12'}" x="95" y="26.1" width="10" height="5.8" rx="2.9" fill="${darkPreview ? '#1f2124' : '#cbd5e1'}" opacity="${darkPreview ? '0.05' : '0.12'}" pointer-events="none"/>` +
              k0ScCorners.map((kc) => {
                const pc = pads[kc.key] || {};
                const lbl = mlrsSmartShortLabel(pc.label || kc.def, 10);
                const isSelK = selKey === kc.key;
                const icObj = pc.icon && pc.icon !== 'none' && FACIA_ICONS[pc.icon] ? FACIA_ICONS[pc.icon] : null;
                const icoSvg = (icObj && icObj.svg)
                  ? `<g transform="translate(${(kc.bx + 22.5).toFixed(1)},${(kc.by + 2.5).toFixed(1)}) scale(0.56)" color="${darkPreview ? LUM_CORE : skirtInk}">${icObj.svg}</g>`
                  : '';
                const strokeC = isSelK ? col.accent : (darkPreview ? LUM_INK : skirtSub);
                return `<g class="mbx-hit" data-surface-id="${kc.key}" data-pad-key="${kc.key}" data-act="${kc.key}" data-scene="${kc.num}" style="cursor:pointer">
                  <rect x="${kc.bx}" y="${kc.by}" width="60" height="30" rx="6.5" fill="${darkPreview ? 'rgba(15,23,42,0.55)' : 'rgba(255,255,255,0.10)'}" stroke="${strokeC}" stroke-width="${isSelK ? '1.8' : '0.85'}"/>
                  ${icoSvg}
                  <text x="${kc.bx + 30}" y="${kc.by + (icoSvg ? 24.5 : 18.5)}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="6.7" font-weight="800" fill="${darkPreview ? LUM_CORE : skirtInk}" pointer-events="none">${escXml(lbl)}</text>
                </g>`;
              }).join('') + `</g>`;
          }
        } else if (skirtPrinted) {
          const gFree = mlrsSmartShortLabel((pads.rotary_turn_free && pads.rotary_turn_free.label) || (pads.rot_turn && pads.rot_turn.label) || 'Dim', 10);
          const gPush = mlrsSmartShortLabel((pads.rotary_turn_pushed && pads.rotary_turn_pushed.label) || 'CCT', 10);
          const g1x = mlrsSmartShortLabel((pads.rotary_push_1x && pads.rotary_push_1x.label) || (pads.rot_push_1x && pads.rot_push_1x.label) || 'Toggle', 10);
          const g2x = mlrsSmartShortLabel((pads.rotary_push_2x && pads.rotary_push_2x.label) || (pads.rot_push_2x && pads.rot_push_2x.label) || 'Scene', 10);
          const gHold = mlrsSmartShortLabel((pads.rotary_hold && pads.rotary_hold.label) || (pads.rot_hold && pads.rot_hold.label) || 'Night', 10);
          const callouts = [
            { badge: '○↻', txt: gFree, x: 15, y: 43, lx1: 42, ly1: 47, lx2: 58, ly2: 61, anchor: 'start' },
            { badge: '⬇↻', txt: gPush, x: 185, y: 43, lx1: 158, ly1: 47, lx2: 138, ly2: 64, anchor: 'end' },
            { badge: '1×', txt: g1x, x: 18, y: 170, lx1: 42, ly1: 164, lx2: 66, ly2: 138, anchor: 'start' },
            { badge: '2×', txt: g2x, x: 182, y: 170, lx1: 158, ly1: 164, lx2: 134, ly2: 138, anchor: 'end' },
            { badge: 'Hold', txt: gHold, x: 100, y: 183, lx1: 100, ly1: 173, lx2: 100, ly2: 147, anchor: 'middle' }
          ];
          cornerSvg = `<g pointer-events="none" data-rotary-compass-callouts="1"${glowAttrR}>` + callouts.map(c =>
            `<line x1="${c.lx1}" y1="${c.ly1}" x2="${c.lx2}" y2="${c.ly2}" stroke="${darkPreview ? LUM_INK : skirtSub}" stroke-width="0.7" opacity="0.52"/>
             <text x="${c.x}" y="${c.y}" text-anchor="${c.anchor}" font-family="Inter,system-ui,sans-serif" font-size="6.1" font-weight="800" fill="${darkPreview ? LUM_CORE : skirtInk}">${escXml(c.badge)} ${escXml(c.txt)}</text>`
          ).join('') + `</g>`;
        }

        // Physical 3D knurled rotary knob puck OR die-cut hole during X-Ray peel/export
        let centerSvg = '';
        if (showDieCut) {
          centerSvg = `<circle cx="${cxR}" cy="${cyR}" r="45" fill="${darkPreview ? '#061420' : '#ffffff'}" stroke="#d97706" stroke-width="2" stroke-dasharray="4 3" data-stencil-cutout="1"/>
            <text x="${cxR}" y="${cyR - 2}" text-anchor="middle" font-family="monospace" font-size="7.2" font-weight="800" fill="#b45309">DIE-CUT</text>
            <text x="${cxR}" y="${cyR + 8}" text-anchor="middle" font-family="monospace" font-size="6.2" font-weight="700" fill="#92400e">OPENING</text>`;
        } else {
          let knurl = '';
          for (let ki = 0; ki < 36; ki++) {
            const ka = (ki * 10) * Math.PI / 180;
            knurl += `<line x1="${(cxR + Math.cos(ka) * 41.2).toFixed(1)}" y1="${(cyR + Math.sin(ka) * 41.2).toFixed(1)}" x2="${(cxR + Math.cos(ka) * 44.5).toFixed(1)}" y2="${(cyR + Math.sin(ka) * 44.5).toFixed(1)}" stroke="${isDarkBody ? '#475569' : '#64748b'}" stroke-width="1.3" opacity="0.65"/>`;
          }
          const capCfg = pads.center_cap || pads.rotary_push_1x || pads.rot_knob_cap || {};
          const capLabel = mlrsSmartShortLabel(capCfg.label || (isZoneK0 ? 'DIM / CCT' : '⏻'), 10);
          const capSub = capCfg.sublabel ? String(capCfg.sublabel).slice(0, 12) : (m.layout === 'k0' ? 'Ø34 CAP' : '○↻ · ⬇↻');
          const capSel = selKey === 'center_cap' || selKey === 'rotary_push_1x' || selKey === 'rot_push_1x';
          const capIconObj = capCfg.icon && capCfg.icon !== 'none' && FACIA_ICONS[capCfg.icon] ? FACIA_ICONS[capCfg.icon] : null;
          const capIconSvg = (capIconObj && capIconObj.svg && m.layout === 'k0')
            ? `<g transform="translate(${cxR - 9},${cyR - 20}) scale(0.75)" color="${darkPreview ? LUM_CORE : skirtInk}" pointer-events="none">${capIconObj.svg}</g>`
            : '';
          centerSvg = `<g data-rotary-knob-puck="1" data-rotary-knob="cap" class="mbx-hit" data-pad-key="${m.layout === 'k0' ? 'center_cap' : 'rotary_push_1x'}" data-act="on" style="cursor:grab;transform-origin:100px 100px;transition:transform 0.14s ease,filter 0.14s ease;">
            <circle cx="${cxR + 1.5}" cy="${cyR + 3.2}" r="45.5" fill="rgba(0,0,0,0.28)" pointer-events="none"/>
            <circle data-rotary-pushed-collar="1" cx="${cxR}" cy="${cyR}" r="47.5" fill="none" stroke="#38bdf8" stroke-width="2.4" opacity="0.0" pointer-events="none"/>
            <circle cx="${cxR}" cy="${cyR}" r="45" fill="url(#${uidR}_puck)" stroke="${darkPreview ? (isSlotLum(capCfg) ? LUM_INK : '#334155') : (capSel ? col.accent : '#0f172a')}" stroke-width="${capSel ? 2.2 : 1.6}"/>
            ${knurl}
            <circle cx="${cxR}" cy="${cyR}" r="38" fill="${capPrinted ? `url(#${uidR}_cap)` : (isDarkBody ? '#1c212b' : '#cbd5e1')}" stroke="${capPrinted && dynTh ? dynTh.accent : (darkPreview ? LUM_INK : (isDarkBody ? '#475569' : '#94a3b8'))}" stroke-width="${capPrinted ? 1.2 : 0.8}" stroke-dasharray="${capPrinted ? 'none' : '2 2'}"${glowAttrR}/>
            <g data-rotary-pointer="1" style="transform-origin:100px 100px;transition:transform 0.12s ease-out;">
              <circle cx="${cxR}" cy="${cyR - 30.5}" r="3.1" fill="${darkPreview ? LUM_CORE : '#38bdf8'}" stroke="#0c4a6e" stroke-width="0.8"/>
              <line x1="${cxR}" y1="${cyR - 25.5}" x2="${cxR}" y2="${cyR - 17}" stroke="${darkPreview ? LUM_INK : '#38bdf8'}" stroke-width="2" stroke-linecap="round"/>
            </g>
            ${capPrinted
              ? `${capIconSvg}<text x="${cxR}" y="${cyR + (capIconSvg ? 10 : 2)}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="${capLabel.length > 5 ? 8.2 : 12}" font-weight="800" fill="${darkPreview ? LUM_CORE : skirtInk}" pointer-events="none">${escXml(capLabel)}</text>
                 <text x="${cxR}" y="${cyR + (capIconSvg ? 20 : 14)}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="5.3" font-weight="800" letter-spacing="0.4" fill="${darkPreview ? LUM_INK : skirtSub}" pointer-events="none">${escXml(capSub)}</text>`
              : `<text x="${cxR}" y="${cyR + 5}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="14" font-weight="700" fill="${isDarkBody ? '#94a3b8' : '#475569'}" pointer-events="none">⏻</text>`}
          </g>`;
        }

        const collarSvg = `<svg viewBox="0 0 200 200" width="${Math.round(200 * sc)}" height="${Math.round(200 * sc)}" data-rotary-composite="1" data-rotary-kit="${rKit}" data-rotary-mode="${rMode}">
          ${defsR}
          <g clip-path="url(#${uidR}_clip)">
            ${isPlate
              ? `<rect x="10" y="10" width="180" height="180" rx="18" fill="${plateFill}" stroke="${plateEdge}" stroke-width="2.2" data-stencil-printable="1"${glowAttrR}/>`
              : `<circle cx="${cxR}" cy="${cyR}" r="88" fill="${plateFill}" stroke="${plateEdge}" stroke-width="2.2" data-stencil-printable="1"${glowAttrR}/>`}
            ${motifSvg}
            ${scaleSvg}
          </g>
          ${isPlate
            ? `<rect x="10" y="10" width="180" height="180" rx="18" fill="none" stroke="${plateEdge}" stroke-width="2.2" pointer-events="none"/>`
            : `<circle cx="${cxR}" cy="${cyR}" r="88" fill="none" stroke="${plateEdge}" stroke-width="2.2" pointer-events="none"/>`}
          <text x="${cxR}" y="${m.layout === 'k0' ? '26' : '23'}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="${m.layout === 'k0' ? '4.8' : '6.4'}" font-weight="800" letter-spacing="${m.layout === 'k0' ? '0.25' : '0.55'}" fill="${skirtInk}" pointer-events="none"${glowAttrR}>${escXml(m.layout === 'k0' && !facia.panelTitle ? (m.id + ' DIAL') : rotTitle)}</text>
          ${cornerSvg}
          ${centerSvg}
        </svg>`;
        return collarSvg;
      }
      if (_pSvg) body += `<g data-partial-stencil-overlay="1">${_pSvg}</g>`;
    }

    return `<svg viewBox="0 0 ${bp.vw} ${bp.vh}" width="${Math.round(bp.vw * sc)}" height="${Math.round(bp.vh * sc)}">${body}</svg>`;
  }

  // Ready-to-load Smart Showcase Presets per Panel Type!
  function getSamplePresetsForModel(modelOrId, opts) {
    const reqTier = (opts && opts.tier)
      ? String(opts.tier)
      : ((typeof document !== 'undefined' && document.documentElement && document.documentElement.getAttribute('data-mlrs-tier')) || 'all');
    const filterTier = (arr) => {
      const annotated = (arr || []).map((preset) => {
        if (!preset || typeof preset !== 'object') return preset;
        const isMultiZone = Number(m.zones || 1) > 1;
        if (!isMultiZone) return preset;
        const clone = Object.assign({}, preset, {
          zone_scoped: true,
          rf_latch_scope: 'Zone-Scoped (latches to active zone)',
          rf_latch_warning: 'Physical Mi-Boxer multi-zone RF hardware latches shared sliders/wheel/mode keys to the last-selected zone (active group_id).'
        });
        if (clone.facia && clone.facia.pads) {
          const nextPads = {};
          Object.keys(clone.facia.pads).forEach((k) => {
            const pv = clone.facia.pads[k];
            const isShared = /^(hue_seg_|sat_seg_|bri_seg_|cct_seg_|bri_bar|cct_bar|sat_bar|center_w|btn_m|btn_sdn|btn_sup|btn_60s)/i.test(k);
            nextPads[k] = (isShared && pv && typeof pv === 'object')
              ? Object.assign({}, pv, { zone_scoped: true, scopeNote: 'Zone-Scoped (latches to active zone)' })
              : pv;
          });
          clone.facia = Object.assign({}, clone.facia, { pads: nextPads });
        }
        return clone;
      });
      if (!reqTier || reqTier === 'all') return annotated;
      if (reqTier === 'lighting') return annotated.filter(p => p.tier === 'lighting');
      if (reqTier === 'smarthome' || reqTier === 'hb' || reqTier === 'ha') return annotated.filter(p => p.tier === 'smarthome');
      return annotated;
    };
    const rawM = typeof modelOrId === 'string' ? (MODELS.find(x => x.id === modelOrId) || { id: modelOrId }) : (modelOrId || MODELS[0]);
    const m = resolveBaseModel(rawM) || rawM;
    const isBlk = m.finish === 'black';
    const defTheme = isBlk ? 'matte_black' : 'pure_white';

    // 0a. SINGLE-COLOR DIMMER HARDWARE (fut020 / single-channel dimmer: FUT087, C3P, PUSH3, K3, K3S, Y1)
    if (m.proto === 'fut020' || m.kind === 'dim' || m.kind === 'y1') {
      const zCount = Number(m.zones || 1);
      const zonePads = {};
      if (zCount > 1) {
        const zNames = ['Living', 'Kitchen', 'Bedroom', 'Patio'];
        for (let zi = 1; zi <= Math.min(zCount, 4); zi++) zonePads['zone_' + zi] = { icon: 'bulb', label: zNames[zi - 1] };
      }
      return filterTier([
        {
          id: 'single_dimmer_lighting', tier: 'lighting',
          name: zCount > 1 ? `${zCount}-Zone Single-Color Dimmer` : 'Single-Color Precision Dimmer (ON/OFF + Brightness)',
          desc: `Hardware-accurate preset for ${m.id} (${m.proto}): uses only physically present Power & Brightness controls (no RGB/CCT keys).`,
          touch_zones: {
            hue_ring: { enabled: false, segments: 1, offset_deg: 0, zone_mask: 65535, labels: [''] },
            sat_bar:  { enabled: false, segments: 1, offset_deg: 0, zone_mask: 65535, labels: [''] },
            bri_bar:  { enabled: true,  segments: 1, offset_deg: 0, zone_mask: 65535, labels: ['Dimmer'] },
            cct_bar:  { enabled: false, segments: 1, offset_deg: 0, zone_mask: 65535, labels: [''] }
          },
          facia: {
            enabled: true, theme: defTheme, panelTitle: 'DIMMER CONTROL', defaultPadStyle: 'keycap', showLedPinhole: true, hideLogo: true,
            pads: Object.assign({
              btn_on:  { icon: 'sun',  label: 'ON' },
              btn_off: { icon: 'moon', label: 'OFF' },
              bri_bar: { icon: 'sun',  label: 'Brightness', sublabel: '1→100%', segmentMode: 'slider', sliderGraphic: 'brightness', sliderMin: 1, sliderMax: 100 }
            }, zonePads)
          }
        },
        {
          id: 'single_dimmer_smarthome', tier: 'smarthome',
          name: 'Smart Level Control (Fan Speed / Blinds Position)',
          desc: `Maps ${m.id}'s physical Power + Dimmer control directly to a single variable smart device (Ceiling Fan %, Motorized Blinds %, or Lamp).`,
          touch_zones: {
            hue_ring: { enabled: false, segments: 1, offset_deg: 0, zone_mask: 65535, labels: [''] },
            sat_bar:  { enabled: false, segments: 1, offset_deg: 0, zone_mask: 65535, labels: [''] },
            bri_bar:  { enabled: true,  segments: 1, offset_deg: 0, zone_mask: 65535, labels: ['Level'] },
            cct_bar:  { enabled: false, segments: 1, offset_deg: 0, zone_mask: 65535, labels: [''] }
          },
          facia: {
            enabled: true, theme: defTheme, panelTitle: 'SMART LEVEL', defaultPadStyle: 'keycap', showLedPinhole: true, hideLogo: true,
            pads: Object.assign({
              btn_on:  { icon: 'fan',  label: 'Active' },
              btn_off: { icon: 'moon', label: 'Off' },
              bri_bar: { icon: 'fan',  label: 'Speed / Open %', sublabel: '0→100%', segmentMode: 'slider', sliderMin: 0, sliderMax: 100 }
            }, zonePads)
          }
        }
      ]);
    }

    // 0b. 1-ZONE CCT-ONLY HARDWARE (K5, K2/K2-B/K2S/K2S-B, K1, S1-W/S1-B, C3)
    if (Number(m.zones || 1) === 1 && (m.proto === 'fut091' || m.proto === 'cct') && m.layout !== 'b0') {
      return filterTier([
        {
          id: 'single_cct_lighting', tier: 'lighting',
          name: '1-Zone CCT White Lighting (Brightness + 2700K–6500K)',
          desc: `Hardware-accurate preset for ${m.id} (1Z CCT): uses only physically present Power, Brightness & Warm-Cool Kelvin keys.`,
          touch_zones: {
            hue_ring: { enabled: false, segments: 1, offset_deg: 0, zone_mask: 65535, labels: [''] },
            sat_bar:  { enabled: false, segments: 1, offset_deg: 0, zone_mask: 65535, labels: [''] },
            bri_bar:  { enabled: true,  segments: 1, offset_deg: 0, zone_mask: 65535, labels: ['Brightness'] },
            cct_bar:  { enabled: true,  segments: 1, offset_deg: 0, zone_mask: 65535, labels: ['2700K–6500K'] }
          },
          facia: {
            enabled: true, theme: defTheme, panelTitle: 'CCT LIGHTING', defaultPadStyle: 'keycap', showLedPinhole: true, hideLogo: true,
            pads: {
              btn_on:  { icon: 'sun',  label: 'ON' },
              btn_off: { icon: 'moon', label: 'OFF' },
              bri_bar: { icon: 'sun',  label: 'Dimmer', sublabel: '5→100%', segmentMode: 'slider', sliderGraphic: 'brightness', sliderMin: 5, sliderMax: 100 },
              cct_bar: { icon: 'bulb', label: 'Kelvin', sublabel: '2700→6500K', segmentMode: 'slider', sliderGraphic: 'cct', sliderMin: 0, sliderMax: 100 }
            }
          }
        },
        {
          id: 'single_cct_smarthome', tier: 'smarthome',
          name: '1-Zone Smart Climate / Fan + Shade Control',
          desc: `Maps ${m.id}'s physical Brightness & CCT controls cleanly to a 2-axis Smart Home target (e.g., Fan Speed + Lamp Warmth or AC Temp + Fan).`,
          touch_zones: {
            hue_ring: { enabled: false, segments: 1, offset_deg: 0, zone_mask: 65535, labels: [''] },
            sat_bar:  { enabled: false, segments: 1, offset_deg: 0, zone_mask: 65535, labels: [''] },
            bri_bar:  { enabled: true,  segments: 1, offset_deg: 0, zone_mask: 65535, labels: ['Primary'] },
            cct_bar:  { enabled: true,  segments: 1, offset_deg: 0, zone_mask: 65535, labels: ['Secondary'] }
          },
          facia: {
            enabled: true, theme: defTheme, panelTitle: 'SMART CONTROL', defaultPadStyle: 'keycap', showLedPinhole: true, hideLogo: true,
            pads: {
              btn_on:  { icon: 'power', label: 'ON' },
              btn_off: { icon: 'moon',  label: 'OFF' },
              bri_bar: { icon: 'fan',   label: 'Fan / Dim %', sublabel: '0→100%' },
              cct_bar: { icon: 'ac',    label: 'Temp / Warmth', sublabel: '18→28°C' }
            }
          }
        }
      ]);
    }

    // 1. SINGLE-ZONE B0: Showcase whole-room multi-device control on ONE single-zone glass panel!
    if (m.layout === 'b0') {
      return filterTier([
        {
          id: 'b0_circadian_lighting', tier: 'lighting',
          name: 'Circadian & Mood Lighting Suite (6-Kelvin Ring + Scenes)',
          desc: 'Turns 1-zone B0 into a pure lighting suite controller: 2700K–6500K Kelvin ring, 3 dimmer scenes & bedside reading/night pads',
          touch_zones: {
            hue_ring: { enabled: true, segments: 6, offset_deg: -30, zone_mask: 65535, labels: ['2700K','3000K','4000K','5000K','6500K','Amber'] },
            sat_bar:  { enabled: true, segments: 3, offset_deg: 0,   zone_mask: 65535, labels: ['100%','45%','10%'] },
            bri_bar:  { enabled: false, segments: 4, offset_deg: 0,  zone_mask: 65535, labels: ['','','',''] },
            cct_bar:  { enabled: false, segments: 4, offset_deg: 0,  zone_mask: 65535, labels: ['','','',''] }
          },
          facia: {
            enabled: true, theme: defTheme, panelTitle: 'SUITE LIGHTING', defaultPadStyle: 'keycap', showLedPinhole: true, hideLogo: true,
            pads: {
              hue_seg_1: { icon: 'bulb',      label: '2700K',   sublabel: 'Warm', luminous: true },
              hue_seg_2: { icon: 'lamp',      label: '3000K',   sublabel: 'Soft' },
              hue_seg_3: { icon: 'downlight', label: '4000K',   sublabel: 'Natural', luminous: true },
              hue_seg_4: { icon: 'sun',       label: '5000K',   sublabel: 'Daylight' },
              hue_seg_5: { icon: 'sparkles',  label: '6500K',   sublabel: 'Task' },
              hue_seg_6: { icon: 'moon',      label: 'Amber',   sublabel: 'Night', luminous: true },
              sat_seg_1: { icon: 'sun',       label: 'Bright' },
              sat_seg_2: { icon: 'lamp',      label: 'Relax' },
              sat_seg_3: { icon: 'moon',      label: 'Dim 10%' },
              center_w:  { icon: 'pendant',   label: 'Main W',  sublabel: '4000K' },
              btn_on:    { icon: 'power',     label: 'Lights On' },
              btn_r:     { icon: 'lamp',      label: 'Bed L' },
              btn_g:     { icon: 'lamp',      label: 'Bed R' },
              btn_b:     { icon: 'strip',     label: 'Cove LED' },
              btn_off:   { icon: 'moon',      label: 'All Off', sublabel: 'Hold Night' },
              btn_m:     { icon: 'sparkles',  label: 'Glow' },
              btn_sdn:   { icon: 'timer',     label: '60m Off' },
              btn_sup:   { icon: 'downlight', label: 'Reading' }
            }
          }
        },
        {
          id: 'b0_minimal_lighting_bw', tier: 'lighting',
          name: 'Minimalist B&W Room Lighting (4-Zone Ring)',
          desc: 'High-contrast monochrome lighting stencil for Main, Bedside, Cove Strip & 1% Nightlight',
          touch_zones: {
            hue_ring: { enabled: true, segments: 4, offset_deg: -45, zone_mask: 65535, labels: ['Main','Bedside','Cove','Night'] },
            sat_bar:  { enabled: false, segments: 4, offset_deg: 0, zone_mask: 65535, labels: ['','','',''] },
            bri_bar:  { enabled: false, segments: 4, offset_deg: 0, zone_mask: 65535, labels: ['','','',''] },
            cct_bar:  { enabled: false, segments: 4, offset_deg: 0, zone_mask: 65535, labels: ['','','',''] }
          },
          facia: {
            enabled: true, theme: 'ink_bw', monochrome: true, panelTitle: 'ROOM LIGHTS', defaultPadStyle: 'outline', showLedPinhole: true, hideLogo: true,
            pads: {
              hue_seg_1: { icon: 'downlight', label: 'Main' },
              hue_seg_2: { icon: 'lamp',      label: 'Bedside' },
              hue_seg_3: { icon: 'strip',     label: 'Cove' },
              hue_seg_4: { icon: 'moon',      label: 'Night 1%' },
              sat_bar:   { style: 'blank' },
              btn_r:     { style: 'blank' },
              btn_g:     { style: 'blank' },
              btn_b:     { style: 'blank' },
              btn_sdn:   { style: 'blank' },
              btn_sup:   { style: 'blank' },
              btn_on:    { icon: 'sun',       label: 'ON' },
              btn_off:   { icon: 'moon',      label: 'OFF' },
              btn_m:     { icon: 'timer',     label: '60s Off' }
            }
          }
        },
        {
          id: 'b0_smart_suite', tier: 'smarthome',
          name: 'Smart Room Multi-Device Hub (6-Slice Ring + Step/Hold)',
          desc: 'Turns 1-zone B0 into a 14-function room controller: Fan (1-6/Hold), Blinds, Curtains, AC, Sonos & Lighting',
          touch_zones: {
            hue_ring: { enabled: true, segments: 6, offset_deg: -30, zone_mask: 65535, labels: ['Fan','Blinds','Curtain','Climate','Audio','Strip'] },
            sat_bar:  { enabled: true, segments: 3, offset_deg: 0,   zone_mask: 65535, labels: ['Bright','Relax','Cinema'] },
            bri_bar:  { enabled: false, segments: 4, offset_deg: 0,  zone_mask: 65535, labels: ['','','',''] },
            cct_bar:  { enabled: false, segments: 4, offset_deg: 0,  zone_mask: 65535, labels: ['','','',''] }
          },
          facia: {
            enabled: true, theme: defTheme, panelTitle: 'MASTER SUITE', defaultPadStyle: 'keycap', showLedPinhole: true, hideLogo: true,
            pads: {
              hue_seg_1: { icon: 'fan',       label: 'Fan',     sublabel: '1-6 • Hold', multifunc: { enabled: true, steps: 6, unit: 'Spd' }, luminous: true },
              hue_seg_2: { icon: 'blinds',    iconEnd: 'moon',  iconPos: 'both', label: 'Blinds',  sublabel: '100→0% Slide', segmentMode: 'slider', sliderGraphic: 'height', sliderMin: 100, sliderMax: 0, sliderPitch: 2.1, sliderArrows: 'triangle', luminous: true },
              hue_seg_3: { icon: 'curtains',  iconEnd: 'sun',   iconPos: 'both', label: 'Curtains',sublabel: '0→100% Slide', segmentMode: 'slider', sliderMin: 0, sliderMax: 100, sliderPitch: 2.1, sliderArrows: 'chevron', luminous: true },
              hue_seg_4: { icon: 'ac',        label: 'AC',      multifunc: { enabled: true, steps: 5, unit: 'Temp' } },
              hue_seg_5: { icon: 'speaker',   label: 'Sonos',   multifunc: { enabled: true, steps: 5, unit: 'Vol' } },
              hue_seg_6: { icon: 'strip',     label: 'Cove',    multifunc: { enabled: true, steps: 4, unit: 'Hue' } },
              sat_seg_1: { icon: 'sun',       label: 'Day' },
              sat_seg_2: { icon: 'coffee',    label: 'Relax' },
              sat_seg_3: { icon: 'tv',        label: 'Movie' },
              center_w:  { icon: 'pendant',   label: 'Main',    sublabel: 'Hold W' },
              btn_on:    { icon: 'power',     label: 'Room On' },
              btn_r:     { icon: 'lamp',      label: 'Bed L',   multifunc: { enabled: true, steps: 3, unit: 'Lvl' } },
              btn_g:     { icon: 'lamp',      label: 'Bed R',   multifunc: { enabled: true, steps: 3, unit: 'Lvl' } },
              btn_b:     { icon: 'desk',      label: 'Desk',    multifunc: { enabled: true, steps: 3, unit: 'Lvl' } },
              btn_off:   { icon: 'moon',      label: 'All Off', sublabel: 'Hold Night' },
              btn_m:     { icon: 'sparkles',  label: 'Scene' },
              btn_sdn:   { icon: 'timer',     label: 'Sleep',   sublabel: '60m' },
              btn_sup:   { icon: 'extractor', label: 'Vent',    multifunc: { enabled: true, steps: 3, unit: 'Spd' } }
            }
          }
        },
        {
          id: 'b0_minimal_bw', tier: 'smarthome',
          name: 'Minimalist B&W Accessibility Stencil (4-Device Ring)',
          desc: 'High-contrast black & white stencil with blanked unused RGB keys',
          touch_zones: {
            hue_ring: { enabled: true, segments: 4, offset_deg: -45, zone_mask: 65535, labels: ['Lights','Fan','Blinds','TV'] },
            sat_bar:  { enabled: false, segments: 4, offset_deg: 0, zone_mask: 65535, labels: ['','','',''] },
            bri_bar:  { enabled: false, segments: 4, offset_deg: 0, zone_mask: 65535, labels: ['','','',''] },
            cct_bar:  { enabled: false, segments: 4, offset_deg: 0, zone_mask: 65535, labels: ['','','',''] }
          },
          facia: {
            enabled: true, theme: 'ink_bw', monochrome: true, panelTitle: 'LIVING ROOM', defaultPadStyle: 'outline', showLedPinhole: true, hideLogo: true,
            pads: {
              hue_seg_1: { icon: 'bulb',   label: 'Lights', multifunc: { enabled: true, steps: 4, unit: 'Bri' } },
              hue_seg_2: { icon: 'fan',    label: 'Fan',    multifunc: { enabled: true, steps: 6, unit: 'Spd' } },
              hue_seg_3: { icon: 'blinds', label: 'Blinds', multifunc: { enabled: true, steps: 4, unit: 'Pos' } },
              hue_seg_4: { icon: 'tv',     label: 'TV',     multifunc: { enabled: true, steps: 3, unit: 'Src' } },
              sat_bar:   { style: 'blank' },
              btn_r:     { style: 'blank' },
              btn_g:     { style: 'blank' },
              btn_b:     { style: 'blank' },
              btn_sdn:   { style: 'blank' },
              btn_sup:   { style: 'blank' },
              btn_on:    { icon: 'sun',    label: 'ON' },
              btn_off:   { icon: 'moon',   label: 'OFF' },
              btn_m:     { icon: 'lock',   label: 'Away' }
            }
          }
        }
      ]);
    }

    // 2. 8-ZONE B8: Standardised 8-Room Icons + Segmented Device Ring / Sliders!
    if (m.layout === 'b8') {
      return filterTier([
        {
          id: 'b8_circadian_scenes_8z', tier: 'lighting',
          name: '8-Room Residence + 6-Kelvin & Dimmer Scenes',
          desc: 'Zones 1-8 mapped to room lights with 6 circadian Kelvin slices and dual Brightness + Warmth bars',
          touch_zones: {
            hue_ring: { enabled: true, segments: 6, offset_deg: -30, zone_mask: 65535, labels: ['2700K','3200K','4000K','5000K','6500K','Night'] },
            sat_bar:  { enabled: true, segments: 2, offset_deg: 0,   zone_mask: 65535, labels: ['Dimmer','Warmth'] },
            bri_bar:  { enabled: false, segments: 4, offset_deg: 0,  zone_mask: 65535, labels: ['','','',''] },
            cct_bar:  { enabled: false, segments: 4, offset_deg: 0,  zone_mask: 65535, labels: ['','','',''] }
          },
          facia: {
            enabled: true, theme: defTheme, panelTitle: 'WHOLE-HOME LIGHTING', defaultPadStyle: 'keycap', showLedPinhole: true, hideLogo: true,
            luminous: { enabled: true, border: true, header: true, slots: false },
            pads: {
              hue_seg_1: { icon: 'bulb',       label: '2700K',   sublabel: 'Warm', luminous: true },
              hue_seg_2: { icon: 'lamp',       label: '3200K',   sublabel: 'Relax' },
              hue_seg_3: { icon: 'downlight',  label: '4000K',   sublabel: 'Natural', luminous: true },
              hue_seg_4: { icon: 'sun',        label: '5000K',   sublabel: 'Daylight' },
              hue_seg_5: { icon: 'sparkles',   label: '6500K',   sublabel: 'Task' },
              hue_seg_6: { icon: 'moon',       label: 'Night',   sublabel: '1% Glow', luminous: true },
              sat_seg_1: { icon: 'sun',        iconPos: 'top',   label: 'Dimmer', segmentMode: 'slider', sliderGraphic: 'brightness', sliderMin: 5, sliderMax: 100, sliderPitch: 2.0, sliderArrows: 'chevron', luminous: true },
              sat_seg_2: { icon: 'bulb',       iconPos: 'top',   label: 'Kelvin', segmentMode: 'slider', sliderGraphic: 'cct', sliderMin: 0, sliderMax: 100, sliderPitch: 2.4, sliderArrows: 'ticks' },
              center_w:  { icon: 'downlight',  label: 'Pure W' },
              btn_on:    { icon: 'power',      label: 'ON', luminous: true },
              btn_off:   { icon: 'moon',       label: 'OFF' },
              btn_sdn:   { icon: 'lamp',       label: 'Soft' },
              btn_m:     { icon: 'sparkles',   label: 'Mood' },
              btn_sup:   { icon: 'sun',        label: 'Bright' },
              zone_0:    { icon: 'home_all',   label: 'All' },
              zone_1:    { icon: 'sofa',       label: 'Living' },
              zone_2:    { icon: 'kitchen',    label: 'Kitchen' },
              zone_3:    { icon: 'dining',     label: 'Dining' },
              zone_4:    { icon: 'bed',        label: 'Master' },
              btn_60s:   { icon: 'timer',      label: '60s Off' },
              zone_5:    { icon: 'bed_single', label: 'Guest' },
              zone_6:    { icon: 'desk',       label: 'Study' },
              zone_7:    { icon: 'bath',       label: 'Bath' },
              zone_8:    { icon: 'garden',     label: 'Alfresco' }
            }
          }
        },
        {
          id: 'b8_petal_zone1_3d_home', tier: 'smarthome',
          name: 'Petal Hybrid: Dedicated Smart Panel (Mode A · Zones 0–8)',
          desc: 'Dedicated single-purpose panel (Mode A): matches incoming group_id 0–8, listens to both kelvin + saturation on the left slider, and cleanly masks the silent bottom zone deck under matte vinyl.',
          touch_zones: {
            hue_ring: { enabled: true, segments: 6, offset_deg: -30, zone_mask: 65535, labels: ['Curtains','Blinds','Split AC','Fan 1-6','Radiator','Lawn'] },
            sat_bar:  { enabled: true, segments: 2, offset_deg: 0,   zone_mask: 65535, labels: ['Gate','Garage'] },
            bri_bar:  { enabled: false, segments: 4, offset_deg: 0,  zone_mask: 65535, labels: ['','','',''] },
            cct_bar:  { enabled: false, segments: 4, offset_deg: 0,  zone_mask: 65535, labels: ['','','',''] }
          },
          facia: {
            v: 2, enabled: true, theme: 'matte_black', fontFamily: 'geometric', fontScale: 102,
            panelMode: 'dedicated_panel', zoneAgnostic: true, dualModeLeftSlider: true,
            panelTitle: '3D SMART HOME • ALL ZONES', defaultPadStyle: 'dark_pill', showLedPinhole: true, hideLogo: true,
            luminous: { enabled: true, border: true, header: true, slots: true },
            bgImage: { presetId: 'sunflower_auto', name: 'Dual-Petal Sunflower', dataUrl: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg"/>', fit: 'stretch', scale: 100, x: 0, y: 0, opacity: 96, padAlpha: 20 },
            pads: {
              hue_seg_1: { style: 'minimal', color: '#0f172a', sliderTrackColor: '#0f172a', icon: 'curtains', iconEnd: 'sun', iconPos: 'both', label: 'Curtains', sublabel: '0→100%', segmentMode: 'slider', sliderMin: 0, sliderMax: 100, sliderPitch: 2.0, sliderArrows: 'chevron', luminous: true },
              hue_seg_2: { style: 'minimal', color: '#0f172a', sliderTrackColor: '#0f172a', icon: 'blinds', iconEnd: 'moon', iconPos: 'both', label: 'Blinds', sublabel: '100→0%', segmentMode: 'slider', sliderMin: 100, sliderMax: 0, sliderPitch: 2.0, sliderArrows: 'triangle', luminous: true },
              hue_seg_3: { style: 'minimal', color: '#0f172a', icon: 'ac', iconPos: 'top', label: 'Split AC', sublabel: '1-5 • Hold', multifunc: { enabled: true, steps: 5, unit: 'Temp' }, luminous: true },
              hue_seg_4: { style: 'minimal', color: '#0f172a', icon: 'fan', iconPos: 'top', label: 'Fan 1-6', sublabel: '1-6 • Hold', multifunc: { enabled: true, steps: 6, unit: 'Spd' }, luminous: true },
              hue_seg_5: { style: 'minimal', color: '#0f172a', icon: 'heater', iconPos: 'top', label: 'Radiator', sublabel: '1-4 • Heat', multifunc: { enabled: true, steps: 4, unit: 'Vlv' }, luminous: true },
              hue_seg_6: { style: 'minimal', color: '#0f172a', sliderTrackColor: '#0f172a', icon: 'sprinkler', iconEnd: 'sun', iconPos: 'both', label: 'Lawn', sublabel: '0→100%', segmentMode: 'slider', sliderMin: 0, sliderMax: 100, sliderPitch: 2.0, sliderArrows: 'dots', luminous: true },
              sat_seg_2: { style: 'minimal', color: '#0f172a', icon: 'garage_door', iconPos: 'top', label: 'Garage' },
              sat_seg_1: { style: 'minimal', color: '#0f172a', icon: 'gate', iconPos: 'top', label: 'Gate' },
              bri_bar:   { customTrack: true, style: 'dark_pill', icon: 'moon', iconEnd: 'sun', iconPos: 'both', label: 'Lights', sublabel: '5→100%', segmentMode: 'slider', sliderMin: 5, sliderMax: 100, sliderPitch: 2.0, sliderArrows: 'chevron', luminous: true },
              center_w:  { style: 'dark_pill', icon: 'sun', label: 'Daylight' },
              btn_on:    { style: 'dark_pill', icon: 'power', label: 'All ON', luminous: true },
              btn_off:   { style: 'dark_pill', icon: 'moon', label: 'All OFF' },
              btn_sdn:   { style: 'dark_pill', icon: 'curtains', label: 'Drapes' },
              btn_m:     { style: 'dark_pill', icon: 'sparkles', label: 'Party FX' },
              btn_sup:   { style: 'dark_pill', icon: 'fan', label: 'Breeze' },
              btn_60s:   { style: 'dark_pill', icon: 'shield_home', label: 'Lockdown' },
              zone_0:    { style: 'blank' },
              zone_1:    { style: 'blank' },
              zone_2:    { style: 'blank' },
              zone_3:    { style: 'blank' },
              zone_4:    { style: 'blank' },
              zone_5:    { style: 'blank' },
              zone_6:    { style: 'blank' },
              zone_7:    { style: 'blank' },
              zone_8:    { style: 'blank' }
            }
          }
        },
        {
          id: 'b8_hybrid_arc_and_bar_sliders', tier: 'smarthome',
          name: 'Hybrid Arc + Straight Sliders (Mode A · Dedicated Panel)',
          desc: 'Mode A Dedicated Panel: matches incoming group_id 0–8, listens to dual kelvin+saturation left slider, masks silent latch deck under matte vinyl, keeps 60S transmitting pad exposed.',
          touch_zones: {
            hue_ring: { enabled: true, segments: 4, offset_deg: -45, zone_mask: 65535, labels: ['Blinds','Fan','Climate','Cinema'] },
            sat_bar:  { enabled: true, segments: 2, offset_deg: 0,   zone_mask: 65535, labels: ['Dimmer','Warmth'] },
            bri_bar:  { enabled: false, segments: 4, offset_deg: 0,  zone_mask: 65535, labels: ['','','',''] },
            cct_bar:  { enabled: false, segments: 4, offset_deg: 0,  zone_mask: 65535, labels: ['','','',''] }
          },
          facia: {
            enabled: true, theme: defTheme, fontFamily: 'geometric', fontScale: 105,
            panelMode: 'dedicated_panel', zoneAgnostic: true, dualModeLeftSlider: true,
            panelTitle: 'HYBRID SLIDER STUDIO', defaultPadStyle: 'keycap', showLedPinhole: true, hideLogo: true,
            luminous: { enabled: true, border: true, header: true, slots: false },
            pads: {
              hue_seg_1: { icon: 'blinds',     iconEnd: 'sun',    iconPos: 'both',  label: 'Blinds',  sublabel: '100→0% Slide', segmentMode: 'slider', sliderGraphic: 'height', sliderMin: 100, sliderMax: 0, sliderPitch: 2.2, sliderArrows: 'chevron', luminous: true },
              hue_seg_2: { icon: 'fan',        iconEnd: 'sparkles', iconPos: 'both', label: 'Fan Spd', sublabel: '0→100% Slide', segmentMode: 'slider', sliderGraphic: 'speed', sliderMin: 0,   sliderMax: 100, sliderPitch: 1.5, sliderArrows: 'triangle', luminous: true },
              hue_seg_3: { icon: 'ac',         iconPos: 'left',   label: 'Climate', sublabel: '1-5 • Hold', multifunc: { enabled: true, steps: 5, unit: 'Temp' } },
              hue_seg_4: { icon: 'tv',         iconPos: 'right',  label: 'Cinema',  sublabel: 'Tap Toggle' },
              sat_seg_1: { icon: 'sun',        iconPos: 'top',    label: 'Dimmer',  segmentMode: 'slider', sliderGraphic: 'brightness', sliderMin: 15,  sliderMax: 100, sliderPitch: 2.0, sliderArrows: 'chevron', luminous: true },
              sat_seg_2: { icon: 'coffee',     iconPos: 'top',    label: 'Warmth',  segmentMode: 'slider', sliderGraphic: 'cct', sliderMin: 0,   sliderMax: 100, sliderPitch: 2.6, sliderArrows: 'ticks' },
              bri_bar:   { customTrack: true, icon: 'moon', iconEnd: 'sun', iconPos: 'both', label: 'Master Dim', sublabel: '5\u2192100%', segmentMode: 'slider', sliderMin: 5, sliderMax: 100, sliderPitch: 2.0, sliderArrows: 'chevron', luminous: true },
              center_w:  { icon: 'downlight',  iconPos: 'top',    label: 'Main W' },
              btn_on:    { icon: 'power',      iconPos: 'top',    label: 'ON', luminous: true },
              btn_off:   { icon: 'moon',       iconPos: 'top',    label: 'OFF' },
              btn_sdn:   { icon: 'curtains',   iconPos: 'top',    label: 'Privacy' },
              btn_m:     { icon: 'sparkles',   iconPos: 'top',    label: 'Scene' },
              btn_sup:   { icon: 'speaker',    iconPos: 'top',    label: 'Sonos',   multifunc: { enabled: true, steps: 5, unit: 'Vol' } },
              btn_60s:   { icon: 'lock',       label: 'Away' },
              zone_0:    { style: 'blank' },
              zone_1:    { style: 'blank' },
              zone_2:    { style: 'blank' },
              zone_3:    { style: 'blank' },
              zone_4:    { style: 'blank' },
              zone_5:    { style: 'blank' },
              zone_6:    { style: 'blank' },
              zone_7:    { style: 'blank' },
              zone_8:    { style: 'blank' }
            }
          }
        },
        {
          id: 'b8_4room_switcher', tier: 'smarthome',
          name: 'B8 4-Room Switcher (Mode B · Rooms 1–4 Active)',
          desc: 'Mode B Multi-Room Switcher: silent latch pads 1–4 switch active room context locally (no RF sent until ON/OFF/slider); unused zones 5–8 masked cleanly.',
          touch_zones: {
            hue_ring: { enabled: false, segments: 4, offset_deg: 0, zone_mask: 65535, labels: ['','','',''] },
            sat_bar:  { enabled: false, segments: 2, offset_deg: 0, zone_mask: 65535, labels: ['',''] },
            bri_bar:  { enabled: false, segments: 4, offset_deg: 0, zone_mask: 65535, labels: ['','','',''] },
            cct_bar:  { enabled: false, segments: 4, offset_deg: 0, zone_mask: 65535, labels: ['','','',''] }
          },
          facia: {
            enabled: true, theme: defTheme, fontFamily: 'sans', fontScale: 100,
            panelMode: 'room_switcher', activeRoomCount: 4, dualModeLeftSlider: true,
            panelTitle: '4-ROOM SWITCHER', defaultPadStyle: 'keycap', showLedPinhole: true, hideLogo: true,
            luminous: { enabled: true, border: true, header: true, slots: false },
            pads: {
              sat_bar:  { icon: 'bulb', label: 'Warm/Sat', sublabel: 'Dual-Mode' },
              bri_bar:  { icon: 'sun',  label: 'Dimmer',   sublabel: '1→100%' },
              center_w: { icon: 'downlight', label: 'White' },
              btn_on:   { icon: 'power', label: 'ON', luminous: true },
              btn_off:  { icon: 'moon',  label: 'OFF' },
              btn_sdn:  { icon: 'lamp',  label: 'S-' },
              btn_m:    { icon: 'sparkles', label: 'M' },
              btn_sup:  { icon: 'sun',   label: 'S+' },
              zone_0:   { icon: 'home_all', label: 'All' },
              zone_1:   { icon: 'sofa',  label: 'Lounge' },
              zone_2:   { icon: 'desk',  label: 'Study' },
              zone_3:   { icon: 'bed',   label: 'Suite' },
              zone_4:   { icon: 'garden', label: 'Patio' },
              btn_60s:  { icon: 'timer', label: '60s Off' },
              zone_5:   { style: 'blank' },
              zone_6:   { style: 'blank' },
              zone_7:   { style: 'blank' },
              zone_8:   { style: 'blank' }
            }
          }
        },
        {
          id: 'b8_whole_home_devices', tier: 'smarthome',
          name: '8-Room Standardised Icons + 6-Device Segmented Wheel',
          desc: 'Zones 1-8 mapped to standardised rooms; Colour Ring segmented into Fan (1-6), Blinds, Curtains, AC, Sonos & Strip',
          touch_zones: {
            hue_ring: { enabled: true, segments: 6, offset_deg: -30, zone_mask: 65535, labels: ['Fan','Blinds','Curtains','AC','Audio','Strip'] },
            sat_bar:  { enabled: true, segments: 3, offset_deg: 0,   zone_mask: 65535, labels: ['Day','Relax','Cinema'] },
            bri_bar:  { enabled: false, segments: 4, offset_deg: 0,  zone_mask: 65535, labels: ['','','',''] },
            cct_bar:  { enabled: false, segments: 4, offset_deg: 0,  zone_mask: 65535, labels: ['','','',''] }
          },
          facia: {
            enabled: true, theme: defTheme, panelTitle: 'SMART HOME CONTROL', defaultPadStyle: 'keycap', showLedPinhole: true, hideLogo: true,
            pads: {
              hue_seg_1: { icon: 'fan',        label: 'Fan',     multifunc: { enabled: true, steps: 6, unit: 'Spd' } },
              hue_seg_2: { icon: 'blinds',     label: 'Blinds',  multifunc: { enabled: true, steps: 4, unit: 'Pos' } },
              hue_seg_3: { icon: 'curtains',   label: 'Drapes',  multifunc: { enabled: true, steps: 4, unit: 'Pos' } },
              hue_seg_4: { icon: 'ac',         label: 'Climate', multifunc: { enabled: true, steps: 5, unit: 'Temp' } },
              hue_seg_5: { icon: 'speaker',    label: 'Sonos',   multifunc: { enabled: true, steps: 5, unit: 'Vol' } },
              hue_seg_6: { icon: 'strip',      label: 'LEDs',    multifunc: { enabled: true, steps: 4, unit: 'Scene' } },
              sat_seg_1: { icon: 'sun',        label: 'Bright' },
              sat_seg_2: { icon: 'coffee',     label: 'Warm' },
              sat_seg_3: { icon: 'tv',         label: 'Movie' },
              center_w:  { icon: 'downlight',  label: 'White' },
              btn_on:    { icon: 'power',      label: 'ON' },
              btn_off:   { icon: 'moon',       label: 'OFF' },
              btn_sdn:   { icon: 'blinds',     label: 'Shut' },
              btn_m:     { icon: 'sparkles',   label: 'Scene' },
              btn_sup:   { icon: 'sun',        label: 'Open' },
              zone_0:    { icon: 'home_all',   label: 'Home' },
              zone_1:    { icon: 'sofa',       label: 'Living' },
              zone_2:    { icon: 'kitchen',    label: 'Kitchen' },
              zone_3:    { icon: 'dining',     label: 'Dining' },
              zone_4:    { icon: 'bed',        label: 'Master' },
              btn_60s:   { icon: 'lock',       label: 'Away' },
              zone_5:    { icon: 'bed_single', label: 'Bed 2' },
              zone_6:    { icon: 'desk',       label: 'Study' },
              zone_7:    { icon: 'bath',       label: 'Bath' },
              zone_8:    { icon: 'garden',     label: 'Patio' }
            }
          }
        },
        {
          id: 'b8_rooms_analog', tier: 'lighting',
          name: '8-Room Standardised Lighting (Continuous Wheel & Sliders)',
          desc: 'Keeps analog Color Wheel & Dimmer sliders while adding crisp Room Icons to Zones 1-8',
          touch_zones: {
            hue_ring: { enabled: false, segments: 6, offset_deg: 0, zone_mask: 65535, labels: ['','','','','',''] },
            sat_bar:  { enabled: false, segments: 4, offset_deg: 0, zone_mask: 65535, labels: ['','','',''] },
            bri_bar:  { enabled: false, segments: 4, offset_deg: 0, zone_mask: 65535, labels: ['','','',''] },
            cct_bar:  { enabled: false, segments: 4, offset_deg: 0, zone_mask: 65535, labels: ['','','',''] }
          },
          facia: {
            enabled: true, theme: defTheme, panelTitle: 'RESIDENCE LIGHTING', defaultPadStyle: 'keycap', showLedPinhole: true, hideLogo: true,
            pads: {
              center_w: { icon: 'sun',        label: 'White' },
              zone_0:   { icon: 'home_all',   label: 'All' },
              zone_1:   { icon: 'sofa',       label: 'Living' },
              zone_2:   { icon: 'kitchen',    label: 'Kitchen' },
              zone_3:   { icon: 'dining',     label: 'Dining' },
              zone_4:   { icon: 'bed',        label: 'Master' },
              btn_60s:  { icon: 'timer',      label: '60s Off' },
              zone_5:   { icon: 'bed_single', label: 'Guest' },
              zone_6:   { icon: 'desk',       label: 'Office' },
              zone_7:   { icon: 'bath',       label: 'Bath' },
              zone_8:   { icon: 'garden',     label: 'Outdoor' }
            }
          }
        }
      ]);
    }

    // 2b. K6 RGB+CCT ROTARY DISPLAY DIAL ONLY (K6 / K6-B — never K1/K2/K3/K5/K0 CCT/dimmer hardware!)
    if (m.kind === 'k6' || m.layout === 'k6' || /^K6(-B)?$/i.test(String(m.id || ''))) {
      return filterTier([
        {
          id: 'k6_circadian_lighting_dial', tier: 'lighting',
          name: 'Circadian Kelvin & Dimmer Lighting Dial',
          desc: 'Pure lighting outer arcs (Dimmer 5–100%, Warm–Cool CCT, Cove Strip, Night 1%) + 7 instant lighting scene buttons',
          touch_zones: {
            hue_ring: { enabled: true, segments: 4, offset_deg: -45, zone_mask: 65535, labels: ['Dimmer','Kelvin','Cove','Night'] },
            sat_bar:  { enabled: false, segments: 2, offset_deg: 0, zone_mask: 65535, labels: ['',''] },
            bri_bar:  { enabled: false, segments: 2, offset_deg: 0, zone_mask: 65535, labels: ['',''] },
            cct_bar:  { enabled: false, segments: 2, offset_deg: 0, zone_mask: 65535, labels: ['',''] }
          },
          facia: {
            enabled: true, theme: defTheme, fontFamily: 'geometric', fontScale: 105,
            panelTitle: 'CIRCADIAN LIGHTING DIAL', defaultPadStyle: 'dark_pill', showLedPinhole: true, hideLogo: true,
            luminous: { enabled: true, border: true, header: true, slots: false },
            pads: {
              hue_seg_1: { style: 'outline', icon: 'moon',      iconEnd: 'sun',  iconPos: 'both', label: 'Dimmer', sublabel: '5→100%', segmentMode: 'slider', sliderGraphic: 'brightness', sliderMin: 5, sliderMax: 100, sliderPitch: 2.0, sliderArrows: 'chevron', luminous: true },
              hue_seg_2: { style: 'outline', icon: 'bulb',      iconEnd: 'sun',  iconPos: 'both', label: 'Kelvin', sublabel: '2700→6500K', segmentMode: 'slider', sliderGraphic: 'cct', sliderMin: 0, sliderMax: 100, sliderPitch: 2.2, sliderArrows: 'ticks', luminous: true },
              hue_seg_3: { style: 'outline', icon: 'strip',     iconPos: 'left', label: 'Cove LED', sublabel: 'Accent' },
              hue_seg_4: { style: 'outline', icon: 'moon',      iconPos: 'left', label: 'Night 1%', sublabel: 'Bedtime', luminous: true },
              btn_on:    { style: 'dark_pill', icon: 'home_all',  iconPos: 'top', label: 'All On', luminous: true },
              btn_bri:   { style: 'dark_pill', icon: 'bulb',      iconPos: 'top', label: '2700K' },
              btn_cct:   { style: 'dark_pill', icon: 'downlight', iconPos: 'top', label: '4000K', luminous: true },
              btn_pal:   { style: 'dark_pill', icon: 'sun',       iconPos: 'top', label: '6500K' },
              btn_sat:   { style: 'dark_pill', icon: 'lamp',      iconPos: 'top', label: 'Reading' },
              btn_m:     { style: 'dark_pill', icon: 'sparkles',  iconPos: 'top', label: 'Mood' },
              btn_dly:   { style: 'dark_pill', icon: 'timer',     iconPos: 'top', label: '60s Off', luminous: true }
            }
          }
        },
        {
          id: 'k6_whole_home_hub', tier: 'smarthome',
          name: 'Whole-Home Smart Dial (Blinds + Fan + Garage + AC + Vacuum + Security)',
          desc: 'Replaces BRI/CCT/SAT with real whole-home controls: 2 Curved Ring Sliders (Blinds 100->0%, Lounge Dimmer 10->100%), 2 Ring Multi-Steps (Ceiling Fan, Split AC), and 7 crisp center buttons (Garage, Gate, Robot Vac, Kettle, Sonos, Alarm & Master)',
          touch_zones: {
            hue_ring: { enabled: true, segments: 4, offset_deg: -45, zone_mask: 65535, labels: ['Dimmer','Fan','Blinds','AC'] },
            sat_bar:  { enabled: false, segments: 2, offset_deg: 0, zone_mask: 65535, labels: ['',''] },
            bri_bar:  { enabled: false, segments: 2, offset_deg: 0, zone_mask: 65535, labels: ['',''] },
            cct_bar:  { enabled: false, segments: 2, offset_deg: 0, zone_mask: 65535, labels: ['',''] }
          },
          facia: {
            enabled: true, theme: defTheme, fontFamily: 'geometric', fontScale: 105,
            panelTitle: 'WHOLE-HOME SMART DIAL', defaultPadStyle: 'dark_pill', showLedPinhole: true, hideLogo: true,
            luminous: { enabled: true, border: true, header: true, slots: false },
            pads: {
              hue_seg_1: { style: 'outline', icon: 'sun',         iconEnd: 'bulb',     iconPos: 'both',  label: 'Lights',  sublabel: '10→100%', segmentMode: 'slider', sliderMin: 10,  sliderMax: 100, sliderPitch: 2.0, sliderArrows: 'chevron', luminous: true },
              hue_seg_2: { style: 'outline', icon: 'fan',         iconPos: 'left',     label: 'Fan',     sublabel: '1-6 • Hold', multifunc: { enabled: true, steps: 6, unit: 'Spd' }, luminous: true },
              hue_seg_3: { style: 'outline', icon: 'blinds',      iconEnd: 'moon',     iconPos: 'both',  label: 'Blinds',  sublabel: '100→0%', segmentMode: 'slider', sliderMin: 100, sliderMax: 0,   sliderPitch: 2.2, sliderArrows: 'triangle', luminous: true },
              hue_seg_4: { style: 'outline', icon: 'ac',          iconPos: 'left',     label: 'Climate', sublabel: '1-5 • Hold', multifunc: { enabled: true, steps: 5, unit: 'Temp' } },
              btn_on:    { style: 'dark_pill', icon: 'home_all',    iconPos: 'top',      label: 'Home', luminous: true },
              btn_bri:   { style: 'dark_pill', icon: 'kettle',      iconPos: 'top',      label: 'Morning' },
              btn_cct:   { style: 'dark_pill', icon: 'garage_door', iconPos: 'top',      label: 'Garage', luminous: true },
              btn_pal:   { style: 'dark_pill', icon: 'sprinkler',   iconPos: 'top',      label: 'Garden' },
              btn_sat:   { style: 'dark_pill', icon: 'robot_vac',   iconPos: 'top',      label: 'Vacuum' },
              btn_m:     { style: 'dark_pill', icon: 'tv',          iconPos: 'top',      label: 'Cinema' },
              btn_dly:   { style: 'dark_pill', icon: 'shield_home', iconPos: 'top',      label: 'Arm Away', luminous: true }
            }
          }
        },
        {
          id: 'k6_accessible_assisted_living', tier: 'smarthome',
          name: 'Accessible Care & Easy-Living Dial (Large Icons, Zero Clutter)',
          desc: 'Designed for older or low-vision residents: 4 intuitive outer zones (Daylight, Breeze Fan, Curtains, Night Sleep) + Care Call, Kettle & TV',
          touch_zones: {
            hue_ring: { enabled: true, segments: 4, offset_deg: -45, zone_mask: 65535, labels: ['Bright','Breeze','Curtains','Night'] },
            sat_bar:  { enabled: false, segments: 2, offset_deg: 0, zone_mask: 65535, labels: ['',''] },
            bri_bar:  { enabled: false, segments: 2, offset_deg: 0, zone_mask: 65535, labels: ['',''] },
            cct_bar:  { enabled: false, segments: 2, offset_deg: 0, zone_mask: 65535, labels: ['',''] }
          },
          facia: {
            enabled: true, theme: 'pure_white', fontFamily: 'sans', fontScale: 115,
            panelTitle: 'EASY ROOM CONTROL', defaultPadStyle: 'dark_pill', showLedPinhole: true, hideLogo: true,
            luminous: { enabled: true, border: true, header: true, slots: true },
            pads: {
              hue_seg_1: { style: 'outline', icon: 'sun',      iconPos: 'left', label: 'Daylight', sublabel: 'Bright On' },
              hue_seg_2: { style: 'outline', icon: 'fan',      iconPos: 'left', label: 'Fan',      sublabel: 'Tap Speed', multifunc: { enabled: true, steps: 4, unit: 'Spd' } },
              hue_seg_3: { style: 'outline', icon: 'moon',     iconPos: 'left', label: 'Bedtime',  sublabel: 'All Off' },
              hue_seg_4: { style: 'outline', icon: 'curtains', iconPos: 'left', label: 'Curtains', sublabel: 'Open/Shut' },
              btn_on:    { style: 'dark_pill', icon: 'sos_help', iconPos: 'top',  label: 'Call Help', luminous: true },
              btn_bri:   { style: 'blank' },
              btn_cct:   { style: 'blank' },
              btn_pal:   { style: 'dark_pill', icon: 'kettle',   iconPos: 'top',  label: 'Kettle' },
              btn_sat:   { style: 'dark_pill', icon: 'tv',       iconPos: 'top',  label: 'TV On' },
              btn_m:     { style: 'blank' },
              btn_dly:   { style: 'blank' }
            }
          }
        },
        {
          id: 'k6_sunflower_6_petal', tier: 'smarthome',
          name: 'Dual-Petal Sunflower Whole-Home Ring (Aligned Inner + Outer Petals)',
          desc: 'Pairs perfectly with the 6-Petal Sunflower graphic: 6 outer device petals + 6 crisp inner room/appliance badges',
          touch_zones: {
            hue_ring: { enabled: true, segments: 6, offset_deg: -30, zone_mask: 65535, labels: ['Lights','Fan','Blinds','AC','Sonos','Garden'] },
            sat_bar:  { enabled: false, segments: 2, offset_deg: 0, zone_mask: 65535, labels: ['',''] },
            bri_bar:  { enabled: false, segments: 2, offset_deg: 0, zone_mask: 65535, labels: ['',''] },
            cct_bar:  { enabled: false, segments: 2, offset_deg: 0, zone_mask: 65535, labels: ['',''] }
          },
          facia: {
            enabled: true, theme: 'matte_black', panelTitle: 'SMART GARDEN & HOME', defaultPadStyle: 'dark_pill', showLedPinhole: true, hideLogo: true,
            luminous: { enabled: true, border: true, header: true, slots: true },
            bgImage: { presetId: 'sunflower_auto', name: 'Dual-Petal Sunflower', dataUrl: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg"/>', fit: 'stretch', scale: 100, x: 0, y: 0, opacity: 96, padAlpha: 18 },
            pads: {
              hue_seg_1: { style: 'minimal', color: '#0f172a', sliderTrackColor: '#0f172a', icon: 'sun', iconEnd: 'bulb', iconPos: 'both', label: 'Lights', sublabel: '10→100% Slide', segmentMode: 'slider', sliderGraphic: 'brightness', sliderMin: 10, sliderMax: 100, sliderPitch: 1.9, sliderArrows: 'chevron', luminous: true },
              hue_seg_2: { style: 'minimal', color: '#0f172a', icon: 'fan',       iconPos: 'top',    label: 'Fan',    sublabel: '1-6 • Hold', multifunc: { enabled: true, steps: 6, unit: 'Spd' }, luminous: true },
              hue_seg_3: { style: 'minimal', color: '#0f172a', sliderTrackColor: '#ffffff', icon: 'blinds', iconEnd: 'moon', iconPos: 'both', label: 'Blinds', sublabel: '100→0% Slide', segmentMode: 'slider', sliderGraphic: 'height', sliderMin: 100, sliderMax: 0, sliderPitch: 2.0, sliderArrows: 'triangle', luminous: true },
              hue_seg_4: { style: 'minimal', color: '#0f172a', icon: 'ac',        iconPos: 'top',    label: 'AC',     sublabel: '1-5 • Hold', multifunc: { enabled: true, steps: 5, unit: 'Temp' }, luminous: true },
              hue_seg_5: { style: 'minimal', color: '#0f172a', icon: 'speaker',   iconPos: 'none',    label: 'Sonos',  sublabel: '1-5 • Vol',  multifunc: { enabled: true, steps: 5, unit: 'Vol' }, luminous: true },
              hue_seg_6: { style: 'minimal', color: '#0f172a', sliderTrackColor: '#ffffff', icon: 'sprinkler', iconEnd: 'sun', iconPos: 'both', label: 'Lawn', sublabel: '0→100% Spray', segmentMode: 'slider', sliderGraphic: 'water_flow', sliderMin: 0, sliderMax: 100, sliderPitch: 2.0, sliderArrows: 'chevron', luminous: true },
              btn_on:    { style: 'dark_pill', icon: 'power',       label: 'Master', luminous: true },
              btn_bri:   { style: 'dark_pill', icon: 'curtains',    label: 'Curtains', luminous: true },
              btn_cct:   { style: 'dark_pill', icon: 'garage_door', label: 'Garage', luminous: true },
              btn_pal:   { style: 'dark_pill', icon: 'gate',        label: 'Gate', luminous: true },
              btn_sat:   { style: 'dark_pill', icon: 'heater',      label: 'Radiator', luminous: true },
              btn_m:     { style: 'dark_pill', icon: 'pool',    label: 'Pool', luminous: true },
              btn_dly:   { style: 'dark_pill', icon: 'shield_home', label: 'Lockdown', luminous: true }
            }
          }
        }
      ]);
    }

    // 2c. MULTI-ZONE CCT-ONLY NON-STRIP REMOTES (C1, C12, Y2, K0, K0S)
    if (Number(m.zones || 1) > 1 && (m.proto === 'fut091' || m.proto === 'cct') && !/^(b1|b2|u1|u2)/i.test(String(m.kind || m.id || ''))) {
      const zc = Math.min(4, Number(m.zones || 4));
      const zLabels = ['Living', 'Kitchen', 'Master', 'Patio'];
      const zIcons = ['sofa', 'kitchen', 'bed', 'garden'];
      const zPads = {
        btn_on:  { icon: 'power', label: 'ON' },
        btn_off: { icon: 'moon',  label: 'OFF' },
        bri_bar: { icon: 'sun',   label: 'Brightness (Active Zone)', sublabel: 'Controls Active Zone' },
        cct_bar: { icon: 'bulb',  label: 'Kelvin (Active Zone)',     sublabel: 'Controls Active Zone' }
      };
      for (let zi = 1; zi <= zc; zi++) zPads['zone_' + zi] = { icon: zIcons[zi - 1], label: zLabels[zi - 1] };
      return filterTier([
        {
          id: 'multizone_cct_lighting', tier: 'lighting',
          name: `${zc}-Zone CCT White Lighting (Zone-Scoped Dimmer & Kelvin)`,
          desc: `Hardware-accurate ${zc}-zone CCT preset for ${m.id}: selecting Zone 1–${zc} latches the shared Brightness & Kelvin controls to that room.`,
          touch_zones: {
            hue_ring: { enabled: false, segments: 1, offset_deg: 0, zone_mask: 65535, labels: [''] },
            sat_bar:  { enabled: false, segments: 1, offset_deg: 0, zone_mask: 65535, labels: [''] },
            bri_bar:  { enabled: true,  segments: 1, offset_deg: 0, zone_mask: 65535, labels: ['Brightness (Active Zone)'] },
            cct_bar:  { enabled: true,  segments: 1, offset_deg: 0, zone_mask: 65535, labels: ['Kelvin (Active Zone)'] }
          },
          facia: {
            enabled: true, theme: defTheme, panelTitle: `${zc}-ZONE CCT LIGHTING`, defaultPadStyle: 'keycap', showLedPinhole: true, hideLogo: true,
            pads: zPads
          }
        }
      ]);
    }

    // 3. STRIP / MULTI-ZONE PANELS (B1..B4, U1..U3, M4, B5): Standardised Room Rockers + Zone-Scoped Shared Bars!
    const topSurf = (m.kind === 'b1' || m.kind === 'u1') ? 'bri_bar' : (m.kind === 'b2' || m.kind === 'u2') ? 'cct_bar' : 'hue_ring';
    const segPref = topSurf === 'bri_bar' ? 'bri_seg_' : topSurf === 'cct_bar' ? 'cct_seg_' : 'hue_seg_';
    return filterTier([
      {
        id: 'strip_dual_dim_cct_lighting', tier: 'lighting',
        name: 'Zone-Scoped Sliders: Dimmer (5–100%) + Kelvin CCT',
        desc: 'Zone-Scoped (latches to active zone): splits the top touch bar into Brightness & Warm-to-Daylight CCT for whichever Zone 1–4 is latched',
        touch_zones: {
          hue_ring: { enabled: topSurf === 'hue_ring', segments: 2, offset_deg: 0, zone_mask: 65535, labels: ['Dimmer','Kelvin'] },
          cct_bar:  { enabled: topSurf === 'cct_bar',  segments: 2, offset_deg: 0, zone_mask: 65535, labels: ['Dimmer','Kelvin'] },
          bri_bar:  { enabled: topSurf === 'bri_bar',  segments: 2, offset_deg: 0, zone_mask: 65535, labels: ['Dimmer','Kelvin'] },
          sat_bar:  { enabled: false, segments: 4, offset_deg: 0, zone_mask: 65535, labels: ['','','',''] }
        },
        facia: {
          enabled: true, theme: defTheme, fontFamily: 'sans', fontScale: 105,
          panelTitle: 'DIMMER + KELVIN CCT', defaultPadStyle: 'keycap', showLedPinhole: true, hideLogo: true,
          pads: {
            [segPref + '1']: { icon: 'moon', iconEnd: 'sun', iconPos: 'both', label: 'Dimmer', sublabel: '5→100% Bri', segmentMode: 'slider', sliderGraphic: 'brightness', sliderMin: 5, sliderMax: 100 },
            [segPref + '2']: { icon: 'bulb', iconEnd: 'sun', iconPos: 'both', label: 'Kelvin', sublabel: '2700→6500K', segmentMode: 'slider', sliderGraphic: 'cct', sliderMin: 0, sliderMax: 100 },
            zone_0: { icon: 'home_all', label: 'All' },
            zone_1: { icon: 'sofa',     label: 'Living' },
            zone_2: { icon: 'kitchen',  label: 'Kitchen' },
            zone_3: { icon: 'bed',      label: 'Master' },
            zone_4: { icon: 'garden',   label: 'Alfresco' }
          }
        }
      },
      {
        id: 'strip_4scene_lighting', tier: 'lighting',
        name: '4-Scene Lighting Bar + Room Switches',
        desc: 'Top touch bar triggers Bright, Relax, Reading & Nightlight presets across 4 standardised room switches',
        touch_zones: {
          hue_ring: { enabled: topSurf === 'hue_ring', segments: 4, offset_deg: 0, zone_mask: 65535, labels: ['Bright','Relax','Reading','Night'] },
          cct_bar:  { enabled: topSurf === 'cct_bar',  segments: 4, offset_deg: 0, zone_mask: 65535, labels: ['Bright','Relax','Reading','Night'] },
          bri_bar:  { enabled: topSurf === 'bri_bar',  segments: 4, offset_deg: 0, zone_mask: 65535, labels: ['Bright','Relax','Reading','Night'] },
          sat_bar:  { enabled: false, segments: 4, offset_deg: 0, zone_mask: 65535, labels: ['','','',''] }
        },
        facia: {
          enabled: true, theme: defTheme, panelTitle: 'LIGHTING SCENES', defaultPadStyle: 'keycap', showLedPinhole: true, hideLogo: true,
          pads: {
            [segPref + '1']: { icon: 'sun',       label: 'Bright',  sublabel: '100%', luminous: true },
            [segPref + '2']: { icon: 'bulb',      label: 'Relax',   sublabel: '2700K' },
            [segPref + '3']: { icon: 'lamp',      label: 'Reading', sublabel: '4000K' },
            [segPref + '4']: { icon: 'moon',      label: 'Night',   sublabel: '1% Dim', luminous: true },
            zone_0: { icon: 'home_all', label: 'All' },
            zone_1: { icon: 'sofa',     label: 'Living' },
            zone_2: { icon: 'dining',   label: 'Dining' },
            zone_3: { icon: 'bed',      label: 'Master' },
            zone_4: { icon: 'bath',     label: 'Bath' }
          }
        }
      },
      {
        id: 'strip_dual_linear_sliders', tier: 'smarthome',
        name: 'Dual Straight Variable Sliders (Sheer 0–100% + Blockout 100–0%)',
        desc: 'Splits the straight top touch bar into two independent variable sliders (0–100% & inverted 100–0%) above 4 room rockers',
        touch_zones: {
          hue_ring: { enabled: topSurf === 'hue_ring', segments: 2, offset_deg: 0, zone_mask: 65535, labels: ['Sheer','Blockout'] },
          cct_bar:  { enabled: topSurf === 'cct_bar',  segments: 2, offset_deg: 0, zone_mask: 65535, labels: ['Sheer','Blockout'] },
          bri_bar:  { enabled: topSurf === 'bri_bar',  segments: 2, offset_deg: 0, zone_mask: 65535, labels: ['Sheer','Blockout'] },
          sat_bar:  { enabled: false, segments: 4, offset_deg: 0, zone_mask: 65535, labels: ['','','',''] }
        },
        facia: {
          enabled: true, theme: defTheme, fontFamily: 'sans', fontScale: 105,
          panelTitle: 'DUAL LINEAR SLIDERS', defaultPadStyle: 'keycap', showLedPinhole: true, hideLogo: true,
          pads: {
            [segPref + '1']: { icon: 'curtains', iconEnd: 'sun', iconPos: 'both',   label: 'Sheer',    sublabel: '0→100% Slide', segmentMode: 'slider', sliderMin: 0,   sliderMax: 100 },
            [segPref + '2']: { icon: 'moon',     iconEnd: 'blinds', iconPos: 'both', label: 'Blockout', sublabel: '100→0% Drop',  segmentMode: 'slider', sliderMin: 100, sliderMax: 0 },
            zone_0: { icon: 'home_all', label: 'All' },
            zone_1: { icon: 'sofa',     label: 'Living' },
            zone_2: { icon: 'kitchen',  label: 'Kitchen' },
            zone_3: { icon: 'bed',      label: 'Master' },
            zone_4: { icon: 'desk',     label: 'Study' }
          }
        }
      },
      {
        id: 'strip_rooms_plus_devices', tier: 'smarthome',
        name: 'Room Rockers + 4-Device Segmented Bar (Fan/Blinds/AC/Audio)',
        desc: 'Top touch strip becomes 4 multi-function device pads (Tap = Step 1-6, Hold = Toggle); bottom rockers use standardised Room Icons',
        touch_zones: {
          hue_ring: { enabled: topSurf === 'hue_ring', segments: 4, offset_deg: 0, zone_mask: 65535, labels: ['Fan','Blinds','AC','Audio'] },
          cct_bar:  { enabled: topSurf === 'cct_bar',  segments: 4, offset_deg: 0, zone_mask: 65535, labels: ['Fan','Blinds','AC','Audio'] },
          bri_bar:  { enabled: topSurf === 'bri_bar',  segments: 4, offset_deg: 0, zone_mask: 65535, labels: ['Fan','Blinds','AC','Audio'] },
          sat_bar:  { enabled: false, segments: 4, offset_deg: 0, zone_mask: 65535, labels: ['','','',''] }
        },
        facia: {
          enabled: true, theme: defTheme, panelTitle: 'APARTMENT SUITE', defaultPadStyle: 'keycap', showLedPinhole: true, hideLogo: true,
          pads: {
            [segPref + '1']: { icon: 'fan',      label: 'Fan',     sublabel: '1-6 • Hold', multifunc: { enabled: true, steps: 6, unit: 'Spd' }, luminous: true },
            [segPref + '2']: { icon: 'blinds',   iconEnd: 'sun',   iconPos: 'both', label: 'Blinds',  sublabel: '100→0%', segmentMode: 'slider', sliderMin: 100, sliderMax: 0, sliderPitch: 2.0, sliderArrows: 'chevron', luminous: true },
            [segPref + '3']: { icon: 'ac',       label: 'Climate', multifunc: { enabled: true, steps: 5, unit: 'Temp' } },
            [segPref + '4']: { icon: 'speaker',  label: 'Sonos',   multifunc: { enabled: true, steps: 5, unit: 'Vol' } },
            zone_0: { icon: 'home_all', label: 'All' },
            zone_1: { icon: 'sofa',     label: 'Living' },
            zone_2: { icon: 'kitchen',  label: 'Kitchen' },
            zone_3: { icon: 'bed',      label: 'Master' },
            zone_4: { icon: 'garden',   label: 'Patio' }
          }
        }
      },
      {
        id: 'strip_bw_print', tier: 'lighting',
        name: 'High-Contrast B&W Room Stencil',
        desc: 'Clean monochrome room rockers and crisp graduated dimmer bar ready for 1:1 laser/vinyl printing',
        touch_zones: {
          hue_ring: { enabled: false, segments: 4, offset_deg: 0, zone_mask: 65535, labels: ['','','',''] },
          cct_bar:  { enabled: false, segments: 4, offset_deg: 0, zone_mask: 65535, labels: ['','','',''] },
          bri_bar:  { enabled: false, segments: 4, offset_deg: 0, zone_mask: 65535, labels: ['','','',''] },
          sat_bar:  { enabled: false, segments: 4, offset_deg: 0, zone_mask: 65535, labels: ['','','',''] }
        },
        facia: {
          enabled: true, theme: 'ink_bw', monochrome: true, panelTitle: 'LIGHTING ZONES', defaultPadStyle: 'outline', showLedPinhole: true, hideLogo: true,
          pads: {
            zone_0: { icon: 'home_all', label: 'All' },
            zone_1: { icon: 'sofa',     label: 'Lounge' },
            zone_2: { icon: 'dining',   label: 'Dining' },
            zone_3: { icon: 'bed',      label: 'Bedroom' },
            zone_4: { icon: 'bath',     label: 'Bath' }
          }
        }
      }
    ]);
  }

  // Stamp all packaged factory MiBoxer models as read-only + 3-tier stencil taxonomy!
  const FACTORY_MODELS = MODELS.map(m => {
    m.readonly = true;
    m.isCustom = false;
    stampStencilTaxonomy(m);
    return m;
  });

  function resolveBaseModel(modelOrId) {
    const m = (typeof modelOrId === 'string' ? (getModel(modelOrId) || FACTORY_MODELS[0]) : (modelOrId || FACTORY_MODELS[0]));
    if (m.isCustom && m.baseModel) {
      return FACTORY_MODELS.find(f => f.id === m.baseModel) || m;
    }
    return m;
  }

  function upsertCustomModel(cm) {
    if (!cm || !cm.id) return null;
    const bId = cm.base_model || cm.baseModel || 'B8';
    const base = FACTORY_MODELS.find(f => f.id === bId) || FACTORY_MODELS[0];
    const existingIdx = MODELS.findIndex(x => x.id === cm.id);
    if (existingIdx !== -1) MODELS.splice(existingIdx, 1);
    const entry = {
      id: cm.id,
      base: base.base || base.id,
      baseModel: base.id,
      finish: base.finish || 'white',
      cat: 'custom',
      baseCat: base.cat,
      proto: base.proto,
      zones: base.zones,
      layout: base.layout,
      kind: base.kind,
      name: cm.name || `${base.id} Custom`,
      sub: cm.is_draft ? `WIP Draft ${base.id} (${base.zones}Z)` : `Custom ${base.id} (${base.zones}Z)`,
      readonly: false,
      isCustom: true,
      isDraft: Boolean(cm.is_draft),
      stencilMode: cm.stencil_mode || 'full_panel',
      facia: cm.facia || null,
      touchZones: cm.touch_zones || null,
      suggestedBindings: cm.suggested_bindings || null
    };
    MODELS.unshift(stampStencilTaxonomy(entry));
    return entry;
  }

  function registerCustomModels(rawList) {
    // Strip existing custom entries in-place while keeping MODELS array reference stable
    for (let i = MODELS.length - 1; i >= 0; i--) {
      if (MODELS[i].isCustom) MODELS.splice(i, 1);
    }
    if (!Array.isArray(rawList)) return MODELS;
    rawList.forEach(cm => {
      if (!cm || !cm.id) return;
      const bId = cm.base_model || cm.baseModel || 'B8';
      const base = FACTORY_MODELS.find(f => f.id === bId) || FACTORY_MODELS[0];
      MODELS.unshift(stampStencilTaxonomy({
        id: cm.id,
        base: base.base || base.id,
        baseModel: base.id,
        finish: base.finish || 'white',
        cat: 'custom',
        baseCat: base.cat,
        proto: base.proto,
        zones: base.zones,
        layout: base.layout,
        kind: base.kind,
        name: cm.name || `${base.id} Custom`,
        sub: `Custom ${base.id} (${base.zones}Z)`,
        readonly: false,
        isCustom: true,
        stencilMode: cm.stencil_mode || 'full_panel',
        facia: cm.facia || null,
        touchZones: cm.touch_zones || null
      }));
    });
    return MODELS;
  }

  async function syncCustomModelsFromHub(hubBaseUrl) {
    const base = (hubBaseUrl || '').replace(/\/$/, '');
    try {
      const res = await fetch(`${base}/api/remotes/custom_models`, { cache: 'no-store' });
      if (!res.ok) return MODELS;
      const list = await res.json();
      return registerCustomModels(list);
    } catch (_) {
      return MODELS;
    }
  }

  const _baseRenderModelSvg = renderModelSvg;
  
  // === TIGHTEN_HERO_PUCK_VIEWBOX ===
  function tightenCompactRemoteViewBox(svgStr, m, opts) {
    if (!svgStr || (opts && opts.size === 'thumb')) return svgStr;
    const vbMatch = svgStr.match(/viewBox="([0-9.\-]+)\s+([0-9.\-]+)\s+([0-9.\-]+)\s+([0-9.\-]+)"/);
    if (!vbMatch) return svgStr;
    const vbW = Number(vbMatch[3]), vbH = Number(vbMatch[4]);
    if (!vbW || !vbH || (vbW / vbH) > 0.90) return svgStr; // Already square!

    const lay = String((m && m.layout) || '');
    const isRoundOrSquare = /^(k_display|k6|k5|s_puck|fut087|b0|b_strip|b5|k0|k1|k2|k3|k4|esr2t|push3)$/i.test(lay)
      || /^(K[0-6]|S[12]|B[0-5]|FUT087|ESR2T|PUSH3)/i.test(String((m && m.id) || ''));
    if (!isRoundOrSquare) return svgStr;

    // Find the outer physical shell (<circle r>=42> for round pucks, or square <rect width>=80> for 86x86 panels)
    let bestBox = null;
    const circRe = /<circle\b[^>]*?\bcx="([0-9.]+)"[^>]*?\bcy="([0-9.]+)"[^>]*?\br="([0-9.]+)"/g;
    let cm;
    while ((cm = circRe.exec(svgStr)) !== null) {
      const cx = Number(cm[1]), cy = Number(cm[2]), r = Number(cm[3]);
      if (r >= 42 && r * 2 < vbH * 0.82) {
        if (!bestBox || r * 2 > bestBox.w) bestBox = { x: cx - r, y: cy - r, w: r * 2, h: r * 2 };
      }
    }
    const rectRe = /<rect\b[^>]*?\bx="([0-9.]+)"[^>]*?\by="([0-9.]+)"[^>]*?\bwidth="([0-9.]+)"[^>]*?\bheight="([0-9.]+)"/g;
    let rm;
    while ((rm = rectRe.exec(svgStr)) !== null) {
      const rx = Number(rm[1]), ry = Number(rm[2]), rw = Number(rm[3]), rh = Number(rm[4]);
      if (rw >= 80 && rh >= 80 && rw < vbW * 0.98 && rh < vbH * 0.85 && Math.abs(rw - rh) <= 30) {
        if (!bestBox || rw * rh > bestBox.w * bestBox.h) bestBox = { x: rx, y: ry, w: rw, h: rh };
      }
    }
    if (!bestBox) return svgStr;
    const pad = 12;
    const nx = (bestBox.x - pad).toFixed(1);
    const ny = (bestBox.y - pad).toFixed(1);
    const nw = (bestBox.w + pad * 2).toFixed(1);
    const nh = (bestBox.h + pad * 2).toFixed(1);
    return svgStr.replace(/viewBox="[^"]+"/, `viewBox="${nx} ${ny} ${nw} ${nh}"`);
  }

  function _mbxEnsureLedIndicator(svgStr) {
    if (!svgStr || svgStr.indexOf('data-led-indicator="1"') >= 0 || svgStr.indexOf("data-led-indicator='1'") >= 0) return svgStr;
    const vb = svgStr.match(/viewBox="([0-9.\-]+)[\s,]+([0-9.\-]+)[\s,]+([0-9.\-]+)[\s,]+([0-9.\-]+)"/);
    const vx = vb ? Number(vb[1]) : 0, vy = vb ? Number(vb[2]) : 0;
    const vw = vb ? Number(vb[3]) : 124, vh = vb ? Number(vb[4]) : 200;
    const cx = (vx + vw / 2).toFixed(1);
    const cy = (vy + Math.max(8, Math.min(18, vh * 0.05))).toFixed(1);
    const r = Math.max(1.8, Math.min(2.8, Math.min(vw, vh) * 0.018)).toFixed(1);
    const dot = `<circle data-led-indicator="1" cx="${cx}" cy="${cy}" r="${r}" fill="#475569" stroke="#1e293b" stroke-width="0.6" pointer-events="none"/>`;
    return svgStr.replace(/<\/svg>\s*$/, dot + '</svg>');
  }

  function renderStudioSvg(modelOrId, opts) {
    const o = opts || {};
    const m = (typeof modelOrId === 'string') ? (getModel(modelOrId) || MODELS[0]) : (modelOrId || MODELS[0]);
    const effFacia = o.facia || m.facia || null;
    const effTz = o.touchZones || m.touchZones || null;
    if (isStencilCapable(m) && ((effFacia && effFacia.enabled) || o.editorMode)) {
      return _mbxEnsureLedIndicator(renderCapacitiveStencilSvg(m, Object.assign({}, o, { facia: effFacia, touchZones: effTz })));
    }
    return _mbxEnsureLedIndicator(_baseRenderModelSvg(m, o));
  }

  // Built-in Custom Showcase Remotes demonstrating Segmented Arc Sliders + Straight Bar Sliders
  (function seedBuiltInShowcaseRemotes() {
    const b8Presets = getSamplePresetsForModel('B8');
    const b8Hybrid = b8Presets && (b8Presets.find(p => p.id === 'b8_hybrid_arc_and_bar_sliders') || b8Presets[0]);
    const b8RoomSw = b8Presets && b8Presets.find(p => p.id === 'b8_4room_switcher');
    const b3Presets = getSamplePresetsForModel('B3');
    const b3Dual = b3Presets && b3Presets[0];
    const seeds = [];
    if (b8Hybrid) {
      seeds.push({
        id: 'CUST_B8_SLIDER_SHOWCASE',
        baseId: 'B8',
        name: 'B8 Showcase: Arc + Bar Variable Sliders (Mode A)',
        series: 'Custom Stencil Showcase',
        protocol: 'fut089',
        zones: 8,
        isCustom: true,
        isBuiltInShowcase: true,
        touchZones: b8Hybrid.touch_zones,
        facia: b8Hybrid.facia
      });
    }
    if (b8RoomSw) {
      seeds.push({
        id: 'CUST_B8_4ROOM_SWITCHER',
        baseId: 'B8',
        name: 'B8 Showcase: 4-Room Switcher (Mode B)',
        series: 'Custom Stencil Showcase',
        protocol: 'fut089',
        zones: 8,
        isCustom: true,
        isBuiltInShowcase: true,
        touchZones: b8RoomSw.touch_zones,
        facia: b8RoomSw.facia
      });
    }
    if (b3Dual) {
      seeds.push({
        id: 'CUST_B3_LINEAR_SHOWCASE',
        baseId: 'B3',
        name: 'B3 Showcase: Dual Straight Sliders (0–100% / 100–0%)',
        series: 'Custom Stencil Showcase',
        protocol: 'fut089',
        zones: 4,
        isCustom: true,
        isBuiltInShowcase: true,
        touchZones: b3Dual.touch_zones,
        facia: b3Dual.facia
      });
    }
    if (seeds.length && typeof registerCustomModels === 'function') {
      registerCustomModels(seeds);
    }
  })();

  // Auto-hydrate custom models only when served directly from the ESP32 Hub (skip HA :8123 / HB UI :8581)
  if (typeof fetch === 'function' && typeof document !== 'undefined' && typeof location !== 'undefined') {
    const isHaOrHbShell = location.port === '8123' || location.port === '8581' || /milight_remote_studio|custom_components|homebridge/i.test(location.pathname + (document.currentScript && document.currentScript.src || ''));
    if (!isHaOrHbShell) {
      const curScript = document.currentScript && document.currentScript.src ? new URL(document.currentScript.src, location.href).origin : '';
      syncCustomModelsFromHub(curScript);
    }
  }

  function getModelHardwareTruth(modelOrId) {
    const rawM = typeof modelOrId === 'string' ? (MODELS.find(x => x.id === modelOrId) || FACTORY_MODELS[0]) : (modelOrId || FACTORY_MODELS[0]);
    const m = resolveBaseModel(rawM) || rawM;
    const zones = Number(m.zones || 1);
    const proto = String(m.proto || 'fut089');
    const isMultiZoneLatching = zones > 1;
    const hasRgb = !m.noRgb && /rgb|fut089|fut092|fut096|k6/i.test(proto + ' ' + String(m.cat || ''));
    const hasCct = !m.noCct && ((hasRgb && !/rgbw|fut095|fut096/i.test(proto + ' ' + String(m.id || ''))) || /cct|fut091/i.test(proto + ' ' + String(m.cat || '')));
    const sharedControls = ['Brightness'];
    if (hasCct) sharedControls.push('CCT/Kelvin');
    if (hasRgb) sharedControls.push('ColorWheel', 'W', 'M', 'S+/S-');
    const silentZoneLatchPads = Boolean(m.silentZoneLatchPads);
    const transmittingZoneRockers = Boolean(m.transmittingZoneRockers);
    const singleZoneFixed = Boolean(m.singleZoneFixed);
    const dualModeLeftSlider = m.separateCctSatSliders ? null : (Array.isArray(m.dualModeLeftSlider) ? m.dualModeLeftSlider.slice() : null);
    return {
      id: m.id,
      baseId: m.base || m.id,
      pcbFamily: m.pcbFamily || null,
      zones,
      proto,
      isMultiZoneLatching,
      hasRgb,
      hasCct,
      hasSat: hasRgb && !m.noSat && !/rgbw|fut095|fut096/i.test(proto + ' ' + String(m.id || '')),
      noWhiteBtn: Boolean(m.noWhiteBtn),
      noCct: Boolean(m.noCct),
      separateCctSatSliders: Boolean(m.separateCctSatSliders),
      whiteSpeedSaturation: Boolean(m.whiteSpeedSaturation),
      hasWheelModeBtn: Boolean(m.hasWheelModeBtn),
      noCenterBtn: Boolean(m.noCenterBtn),
      companionHexXor: m.companionHexXor || null,
      silentZoneLatchPads,
      transmittingZoneRockers,
      singleZoneFixed,
      dualModeLeftSlider,
      latchClass: silentZoneLatchPads ? `${zones}Z Silent Zone-Latch (0 RF on 1..${zones}/All)` : (transmittingZoneRockers ? `${zones}Z Transmitting Rockers (ON/OFF + Latch)` : (singleZoneFixed ? '1Z Fixed Direct' : (isMultiZoneLatching ? `${zones}Z Stateful RF Latch (group_id=X)` : '1Z Direct Hardware'))),
      stencilCapable: isStencilCapable(m),
      stencilSupport: getStencilSupportTier(m),
      partialStencilZones: getPartialStencilZones(m),
      sharedControls,
      rfLatchScope: isMultiZoneLatching ? 'Zone-Scoped (latches to active zone)' : 'Single-Zone Direct',
      warnIfZoneAgnostic: (padKey, isPhysicalRf) => {
        if (silentZoneLatchPads && /^(zone_0|zone_[1-8])$/i.test(String(padKey || ''))) {
          return `Silent Latch Pad: On physical ${m.id}, "${padKey}" transmits ZERO RF packets — it only switches active group_id locally on the glass panel.`;
        }
        if (!isMultiZoneLatching || !isPhysicalRf) return null;
        if (/^(hue_seg_|sat_seg_|bri_seg_|cct_seg_|bri_bar|cct_bar|sat_bar|center_w|btn_m|btn_sdn|btn_sup|btn_60s)/i.test(String(padKey || ''))) {
          return `Zone-Scoped RF Warning: On physical ${m.id} (${zones}Z), "${padKey}" ALWAYS sends with the last-selected zone (active group_id). Bind per-Active Zone or use a Mode A Dedicated Panel (zoneAgnostic: true).`;
        }
        return null;
      }
    };
  }

  // === BEGIN CERTIFIED_REMOTE_PROFILES (AUTO-GENERATED) ===
  var CERTIFIED_HARDWARE_PHYSICS = {"B0":{"p":"fut089","z":[0,1],"m":"rgb_cct"},"B1":{"p":"fut089","z":[0,1,2,3,4],"m":"single_color"},"B2":{"p":"fut089","z":[0,1,2,3,4],"m":"cct_only"},"B3":{"p":"rgbw","z":[0,1,2,3,4],"m":"rgbw"},"B4":{"p":"fut089","z":[0,1,2,3,4],"m":"rgb_cct"},"B5":{"p":"fut089","z":[0,1,2,3,4],"m":"single_color","b":[9,137]},"C1":{"p":"cct","z":[0,1,2,3,4],"m":"single_color","cx":"0x0080"},"C12":{"p":"fut089","z":[1,2,3,4],"m":"cct_only"},"C2":{"p":"fut089","z":[0,1,2,3,4],"m":"single_color","b":[10]},"C3":{"p":"fut089","z":[1],"m":"cct_only","flags":["ledBO"]},"C3P":{"p":"fut089","z":[1],"m":"single_color"},"C4":{"p":"fut089","z":[1],"m":"rgb_cct","flags":["ledGRO"]},"C5":{"p":"fut089","z":[0,1,2,3,4],"m":"rgbw","cx":"0x0080"},"C8":{"p":"fut089","z":[0,1,2,3,4,5,6,7,8],"m":"rgb_cct"},"FUT006":{"p":"cct","z":[0,1,2,3,4],"m":"cct_only","flags":["rev3s"]},"FUT007":{"p":"cct","z":[0,1,2,3,4],"m":"cct_only"},"FUT087-B":{"p":"fut089","z":[1],"m":"single_color"},"FUT088":{"p":"fut089","z":[1],"m":"rgb_cct","b":[17]},"FUT089S":{"p":"fut089","z":[0,1,2,3,4,5,6],"m":"rgb_cct","b":[9,137]},"FUT092-B":{"p":"fut089","z":[0,1,2,3,4],"m":"rgb_cct","b":[17],"flags":["sepCS"]},"FUT094":{"p":"fut089","z":[0,1,2,3,4],"m":"cct_only","b":[9,137]},"FUT095":{"p":"rgbw","z":[0,1,2,3,4],"m":"rgbw","flags":["noCct"]},"FUT096":{"p":"rgbw","z":[0,1,2,3,4],"m":"rgbw","flags":["noCct"]},"FUT100":{"p":"fut089","z":[0,1,2,3,4,5],"m":"rgb_cct","b":[9,137]},"K0":{"p":"fut089","z":[1],"m":"cct_only","b":[9,137]},"K0S":{"p":"fut089","z":[1,2,3,4],"m":"cct_only"},"K1":{"p":"fut089","z":[1],"m":"cct_only"},"K2":{"p":"cct","z":[1],"m":"cct_only"},"K3":{"p":"fut089","z":[1],"m":"cct_only","flags":["wheelOn"]},"K3P":{"p":"fut089","z":[1],"m":"cct_only","flags":["wheelOn"]},"K3S":{"p":"fut089","z":[1],"m":"single_color","flags":["wheelOn","noCct"]},"K4":{"p":"fut089","z":[0,1,2,3,4],"m":"single_color"},"K5":{"p":"fut089","z":[0,1,4],"m":"cct_only","b":[9,137],"flags":["masterZ1"]},"K6":{"p":"fut089","z":[1],"m":"rgb_cct","b":[9,137]},"PUSH3":{"p":"fut089","z":[0,2],"m":"single_color","flags":["hidUnlk"]},"PUSH3-2":{"p":"fut089","z":[0,1,3],"m":"single_color","flags":["hidUnlk"]},"S1-W":{"p":"fut089","z":[1],"m":"cct_only","flags":["rev3s"]},"S1W+":{"p":"fut089","z":[0,1,2,3,4],"m":"cct_only","flags":["rev3s"]},"S2-W":{"p":"fut089","z":[1],"m":"rgb_cct"},"S2W+":{"p":"fut089","z":[1,2,3,4],"m":"rgb_cct"},"U1":{"p":"fut089","z":[0,1,2,3],"m":"single_color","b":[9,137],"flags":["t60s"]},"U2":{"p":"fut089","z":[0,1,2,3],"m":"cct_only","b":[9,137],"flags":["t60s"]},"U3":{"p":"fut089","z":[0,1,2,3],"m":"rgbw","cx":"0x0080","flags":["noCctSlider"]},"Y1":{"p":"fut089","z":[0,1,2,3],"m":"single_color","b":[9,137]},"Y2":{"p":"fut089","z":[0,1,2,3],"m":"cct_only","b":[9,137]},"Y3":{"p":"fut089","z":[0,1,2,3],"m":"rgbw","cx":"0x0080"},"B0-B":{"p":"fut089","z":[0,1],"m":"rgb_cct","via":"B0","st":"full"},"B1-B":{"p":"fut089","z":[0,1,2,3,4],"m":"single_color","via":"B1","st":"full"},"B2-B":{"p":"fut089","z":[0,1,2,3,4],"m":"cct_only","via":"B2","st":"full"},"B3-B":{"p":"rgbw","z":[0,1,2,3,4],"m":"rgbw","via":"B3","st":"full"},"B4-B":{"p":"fut089","z":[0,1,2,3,4],"m":"rgb_cct","via":"B4","st":"full"},"B5-B":{"p":"fut089","z":[0,1,2,3,4],"m":"single_color","via":"B5","st":"full","b":[9,137]},"FUT007-B":{"p":"cct","z":[0,1,2,3,4],"m":"cct_only","via":"FUT007","st":"none"},"FUT087":{"p":"fut089","z":[1],"m":"single_color","via":"FUT087-B","st":"none"},"FUT092":{"p":"fut089","z":[0,1,2,3,4],"m":"rgb_cct","via":"FUT092-B","st":"none","b":[17],"flags":["sepCS"]},"FUT096-B":{"p":"rgbw","z":[0,1,2,3,4],"m":"rgbw","via":"FUT095","st":"none","flags":["noCct"]},"K2-B":{"p":"cct","z":[1],"m":"cct_only","via":"K2","st":"none"},"K2S":{"p":"cct","z":[1],"m":"cct_only","via":"K2","st":"partial"},"K2S-B":{"p":"cct","z":[1],"m":"cct_only","via":"K2","st":"partial"},"S1-B":{"p":"fut089","z":[1],"m":"cct_only","via":"S1-W","st":"partial","flags":["rev3s"]},"S2-B":{"p":"fut089","z":[1],"m":"rgb_cct","via":"S2-W","st":"partial"}};
  var CERTIFIED_OPCODE_RULES = [{"model":"B5","proto":"fut089","groupId":0,"button_id":9,"argument":0,"slotId":"scene","gesture":"single","gestureId":"short_recall_scene","action":"scene_1","triggerType":"discrete_trigger","isNativeHold":false,"label":"B5 Scene Keys (S1..S4)"},{"model":"B5","proto":"fut089","groupId":0,"button_id":137,"argument":0,"slotId":"scene","gesture":"long","gestureId":"hold_save_scene","action":"scene_1_hold","triggerType":"native_hardware_hold","isNativeHold":true,"label":"B5 Scene Keys (S1..S4) (Hold 3s)"},{"model":"C2","proto":"fut089","groupId":4,"button_id":10,"argument":0,"slotId":"timer_0p5h","gesture":"single","gestureId":"tap_timer","action":"timer_0p5h_tap_timer","triggerType":"discrete_trigger","isNativeHold":false,"label":"C2 Timer Key (0.5h)"},{"model":"C2","proto":"fut089","groupId":4,"button_id":10,"argument":1,"slotId":"timer_1h","gesture":"single","gestureId":"tap_timer","action":"timer_1h_tap_timer","triggerType":"discrete_trigger","isNativeHold":false,"label":"C2 Timer Key (1h)"},{"model":"C2","proto":"fut089","groupId":4,"button_id":10,"argument":2,"slotId":"timer_2h","gesture":"single","gestureId":"tap_timer","action":"timer_2h_tap_timer","triggerType":"discrete_trigger","isNativeHold":false,"label":"C2 Timer Key (2h)"},{"model":"C2","proto":"fut089","groupId":4,"button_id":10,"argument":3,"slotId":"timer_4h","gesture":"single","gestureId":"tap_timer","action":"timer_4h_tap_timer","triggerType":"discrete_trigger","isNativeHold":false,"label":"C2 Timer Key (4h)"},{"model":"C2","proto":"fut089","groupId":4,"button_id":10,"argument":4,"slotId":"timer_8h","gesture":"single","gestureId":"tap_timer","action":"timer_8h_tap_timer","triggerType":"discrete_trigger","isNativeHold":false,"label":"C2 Timer Key (8h)"},{"model":"FUT088","proto":"fut089","groupId":1,"button_id":17,"argument":10,"slotId":"off","gesture":"single","gestureId":"hold_night","action":"night_mode","triggerType":"discrete_trigger","isNativeHold":false,"label":"FUT088 OFF Touch Key"},{"model":"FUT088","proto":"fut089","groupId":1,"button_id":17,"argument":18,"slotId":"mode_speed_up","gesture":"single","gestureId":"hold_2s_static_save","action":"delay_off_10m","triggerType":"discrete_trigger","isNativeHold":false,"label":"FUT088 Speed+ (S+)"},{"model":"FUT089S","proto":"fut089","groupId":1,"button_id":9,"argument":0,"slotId":"scene_1","gesture":"single","gestureId":"short_scene_recall","action":"scene_1","triggerType":"discrete_trigger","isNativeHold":false,"label":"FUT089S Scene 1 Button (1␣)"},{"model":"FUT089S","proto":"fut089","groupId":1,"button_id":137,"argument":0,"slotId":"scene_1","gesture":"long","gestureId":"hold_3s_scene_save","action":"scene_1_hold","triggerType":"native_hardware_hold","isNativeHold":true,"label":"FUT089S Scene 1 Button (1␣) (Hold 3s)"},{"model":"FUT089S","proto":"fut089","groupId":1,"button_id":9,"argument":1,"slotId":"scene_2","gesture":"single","gestureId":"short_scene_recall","action":"scene_2","triggerType":"discrete_trigger","isNativeHold":false,"label":"FUT089S Scene 2 Button (2␣)"},{"model":"FUT089S","proto":"fut089","groupId":1,"button_id":137,"argument":1,"slotId":"scene_2","gesture":"long","gestureId":"hold_3s_scene_save","action":"scene_2_hold","triggerType":"native_hardware_hold","isNativeHold":true,"label":"FUT089S Scene 2 Button (2␣) (Hold 3s)"},{"model":"FUT089S","proto":"fut089","groupId":1,"button_id":9,"argument":2,"slotId":"scene_3","gesture":"single","gestureId":"short_scene_recall","action":"scene_3","triggerType":"discrete_trigger","isNativeHold":false,"label":"FUT089S Scene 3 Button (3␣)"},{"model":"FUT089S","proto":"fut089","groupId":1,"button_id":137,"argument":2,"slotId":"scene_3","gesture":"long","gestureId":"hold_3s_scene_save","action":"scene_3_hold","triggerType":"native_hardware_hold","isNativeHold":true,"label":"FUT089S Scene 3 Button (3␣) (Hold 3s)"},{"model":"FUT089S","proto":"fut089","groupId":1,"button_id":9,"argument":3,"slotId":"scene_4","gesture":"single","gestureId":"short_scene_recall","action":"scene_4","triggerType":"discrete_trigger","isNativeHold":false,"label":"FUT089S Scene 4 Button (4␣)"},{"model":"FUT089S","proto":"fut089","groupId":1,"button_id":137,"argument":3,"slotId":"scene_4","gesture":"long","gestureId":"hold_3s_scene_save","action":"scene_4_hold","triggerType":"native_hardware_hold","isNativeHold":true,"label":"FUT089S Scene 4 Button (4␣) (Hold 3s)"},{"model":"FUT092-B","proto":"fut089","groupId":0,"button_id":17,"argument":9,"slotId":"off","gesture":"single","gestureId":"hold_night","action":"night_mode","triggerType":"discrete_trigger","isNativeHold":false,"label":"FUT092-B Master OFF (O)"},{"model":"FUT092-B","proto":"fut089","groupId":1,"button_id":17,"argument":10,"slotId":"zone_1","gesture":"single","gestureId":"hold_night","action":"night_mode","triggerType":"discrete_trigger","isNativeHold":false,"label":"FUT092-B Zone 1 Rocker (| / O)"},{"model":"FUT092-B","proto":"fut089","groupId":2,"button_id":17,"argument":11,"slotId":"zone_2","gesture":"single","gestureId":"hold_night","action":"night_mode","triggerType":"discrete_trigger","isNativeHold":false,"label":"FUT092-B Zone 2 Rocker (| / O)"},{"model":"FUT092-B","proto":"fut089","groupId":3,"button_id":17,"argument":12,"slotId":"zone_3","gesture":"single","gestureId":"hold_night","action":"night_mode","triggerType":"discrete_trigger","isNativeHold":false,"label":"FUT092-B Zone 3 Rocker (| / O)"},{"model":"FUT092-B","proto":"fut089","groupId":4,"button_id":17,"argument":13,"slotId":"zone_4","gesture":"single","gestureId":"hold_night","action":"night_mode","triggerType":"discrete_trigger","isNativeHold":false,"label":"FUT092-B Zone 4 Rocker (| / O)"},{"model":"FUT092-B","proto":"fut089","groupId":1,"button_id":17,"argument":1,"slotId":"hold_on_white","gesture":"single","gestureId":"hold_on_white","action":"hold_on_white_hold_on_white","triggerType":"discrete_trigger","isNativeHold":false,"label":"FUT092-B Long-Press Master | or Zone | (ON) — White Mode (NO 'W' button)"},{"model":"FUT094","proto":"fut089","groupId":4,"button_id":9,"argument":0,"slotId":"scene_1","gesture":"single","gestureId":"short_scene_recall","action":"scene_1","triggerType":"discrete_trigger","isNativeHold":false,"label":"FUT094 Scene S1 Button"},{"model":"FUT094","proto":"fut089","groupId":4,"button_id":137,"argument":0,"slotId":"scene_1","gesture":"long","gestureId":"hold_3s_scene_save","action":"scene_1_hold","triggerType":"native_hardware_hold","isNativeHold":true,"label":"FUT094 Scene S1 Button (Hold 3s)"},{"model":"FUT094","proto":"fut089","groupId":4,"button_id":9,"argument":1,"slotId":"scene_2","gesture":"single","gestureId":"short_scene_recall","action":"scene_2","triggerType":"discrete_trigger","isNativeHold":false,"label":"FUT094 Scene S2 Button"},{"model":"FUT094","proto":"fut089","groupId":4,"button_id":137,"argument":1,"slotId":"scene_2","gesture":"long","gestureId":"hold_3s_scene_save","action":"scene_2_hold","triggerType":"native_hardware_hold","isNativeHold":true,"label":"FUT094 Scene S2 Button (Hold 3s)"},{"model":"FUT094","proto":"fut089","groupId":4,"button_id":9,"argument":2,"slotId":"scene_3","gesture":"single","gestureId":"short_scene_recall","action":"scene_3","triggerType":"discrete_trigger","isNativeHold":false,"label":"FUT094 Scene S3 Button"},{"model":"FUT094","proto":"fut089","groupId":4,"button_id":137,"argument":2,"slotId":"scene_3","gesture":"long","gestureId":"hold_3s_scene_save","action":"scene_3_hold","triggerType":"native_hardware_hold","isNativeHold":true,"label":"FUT094 Scene S3 Button (Hold 3s)"},{"model":"FUT100","proto":"fut089","groupId":5,"button_id":9,"argument":0,"slotId":"scene_1","gesture":"single","gestureId":"short_scene_recall","action":"scene_1","triggerType":"discrete_trigger","isNativeHold":false,"label":"FUT100 Scene 1 Button (1␣)"},{"model":"FUT100","proto":"fut089","groupId":5,"button_id":137,"argument":0,"slotId":"scene_1","gesture":"long","gestureId":"hold_3s_scene_save","action":"scene_1_hold","triggerType":"native_hardware_hold","isNativeHold":true,"label":"FUT100 Scene 1 Button (1␣) (Hold 3s)"},{"model":"FUT100","proto":"fut089","groupId":5,"button_id":9,"argument":1,"slotId":"scene_2","gesture":"single","gestureId":"short_scene_recall","action":"scene_2","triggerType":"discrete_trigger","isNativeHold":false,"label":"FUT100 Scene 2 Button (2␣)"},{"model":"FUT100","proto":"fut089","groupId":5,"button_id":137,"argument":1,"slotId":"scene_2","gesture":"long","gestureId":"hold_3s_scene_save","action":"scene_2_hold","triggerType":"native_hardware_hold","isNativeHold":true,"label":"FUT100 Scene 2 Button (2␣) (Hold 3s)"},{"model":"FUT100","proto":"fut089","groupId":5,"button_id":9,"argument":2,"slotId":"scene_3","gesture":"single","gestureId":"short_scene_recall","action":"scene_3","triggerType":"discrete_trigger","isNativeHold":false,"label":"FUT100 Scene 3 Button (3␣)"},{"model":"FUT100","proto":"fut089","groupId":5,"button_id":137,"argument":2,"slotId":"scene_3","gesture":"long","gestureId":"hold_3s_scene_save","action":"scene_3_hold","triggerType":"native_hardware_hold","isNativeHold":true,"label":"FUT100 Scene 3 Button (3␣) (Hold 3s)"},{"model":"K0","proto":"fut089","groupId":1,"button_id":9,"argument":0,"slotId":"scene_1","gesture":"single","gestureId":"short_scene_recall","action":"scene_1","triggerType":"discrete_trigger","isNativeHold":false,"label":"K0 Scene 1 Corner Button (Top-Left · 1*)"},{"model":"K0","proto":"fut089","groupId":1,"button_id":137,"argument":0,"slotId":"scene_1","gesture":"long","gestureId":"hold_3s_scene_save","action":"scene_1_hold","triggerType":"native_hardware_hold","isNativeHold":true,"label":"K0 Scene 1 Corner Button (Top-Left · 1*) (Hold 3s)"},{"model":"K0","proto":"fut089","groupId":1,"button_id":9,"argument":1,"slotId":"scene_2","gesture":"single","gestureId":"short_scene_recall","action":"scene_2","triggerType":"discrete_trigger","isNativeHold":false,"label":"K0 Scene 2 Corner Button (Top-Right · 2*)"},{"model":"K0","proto":"fut089","groupId":1,"button_id":137,"argument":1,"slotId":"scene_2","gesture":"long","gestureId":"hold_3s_scene_save","action":"scene_2_hold","triggerType":"native_hardware_hold","isNativeHold":true,"label":"K0 Scene 2 Corner Button (Top-Right · 2*) (Hold 3s)"},{"model":"K0","proto":"fut089","groupId":1,"button_id":9,"argument":2,"slotId":"scene_3","gesture":"single","gestureId":"short_scene_recall","action":"scene_3","triggerType":"discrete_trigger","isNativeHold":false,"label":"K0 Scene 3 Corner Button (Bottom-Left · 3*)"},{"model":"K0","proto":"fut089","groupId":1,"button_id":137,"argument":2,"slotId":"scene_3","gesture":"long","gestureId":"hold_3s_scene_save","action":"scene_3_hold","triggerType":"native_hardware_hold","isNativeHold":true,"label":"K0 Scene 3 Corner Button (Bottom-Left · 3*) (Hold 3s)"},{"model":"K0","proto":"fut089","groupId":1,"button_id":9,"argument":3,"slotId":"scene_4","gesture":"single","gestureId":"short_scene_recall","action":"scene_4","triggerType":"discrete_trigger","isNativeHold":false,"label":"K0 Scene 4 Corner Button (Bottom-Right · 4*)"},{"model":"K0","proto":"fut089","groupId":1,"button_id":137,"argument":3,"slotId":"scene_4","gesture":"long","gestureId":"hold_3s_scene_save","action":"scene_4_hold","triggerType":"native_hardware_hold","isNativeHold":true,"label":"K0 Scene 4 Corner Button (Bottom-Right · 4*) (Hold 3s)"},{"model":"K5","proto":"fut089","groupId":1,"button_id":9,"argument":0,"slotId":"zone_1","gesture":"single","gestureId":"short_recall","action":"scene_1","triggerType":"discrete_trigger","isNativeHold":false,"label":"K5 Scene / Zone 1 Button"},{"model":"K5","proto":"fut089","groupId":1,"button_id":137,"argument":0,"slotId":"zone_1","gesture":"long","gestureId":"long_save","action":"scene_1_hold","triggerType":"native_hardware_hold","isNativeHold":true,"label":"K5 Scene / Zone 1 Button (Hold 3s)"},{"model":"K5","proto":"fut089","groupId":1,"button_id":9,"argument":1,"slotId":"zone_2","gesture":"single","gestureId":"short_recall","action":"scene_2","triggerType":"discrete_trigger","isNativeHold":false,"label":"K5 Scene / Zone 2 Button"},{"model":"K5","proto":"fut089","groupId":1,"button_id":137,"argument":1,"slotId":"zone_2","gesture":"long","gestureId":"long_save","action":"scene_2_hold","triggerType":"native_hardware_hold","isNativeHold":true,"label":"K5 Scene / Zone 2 Button (Hold 3s)"},{"model":"K5","proto":"fut089","groupId":1,"button_id":9,"argument":2,"slotId":"zone_3","gesture":"single","gestureId":"short_recall","action":"scene_3","triggerType":"discrete_trigger","isNativeHold":false,"label":"K5 Scene / Zone 3 Button"},{"model":"K5","proto":"fut089","groupId":1,"button_id":137,"argument":2,"slotId":"zone_3","gesture":"long","gestureId":"long_save","action":"scene_3_hold","triggerType":"native_hardware_hold","isNativeHold":true,"label":"K5 Scene / Zone 3 Button (Hold 3s)"},{"model":"K5","proto":"fut089","groupId":1,"button_id":9,"argument":3,"slotId":"zone_4","gesture":"single","gestureId":"short_recall","action":"scene_4","triggerType":"discrete_trigger","isNativeHold":false,"label":"K5 Scene / Zone 4 Button"},{"model":"K5","proto":"fut089","groupId":1,"button_id":137,"argument":3,"slotId":"zone_4","gesture":"long","gestureId":"long_save","action":"scene_4_hold","triggerType":"native_hardware_hold","isNativeHold":true,"label":"K5 Scene / Zone 4 Button (Hold 3s)"},{"model":"K6","proto":"fut089","groupId":1,"button_id":9,"argument":0,"slotId":"scene_1","gesture":"single","gestureId":"short_scene_recall","action":"scene_1","triggerType":"discrete_trigger","isNativeHold":false,"label":"K6 Scene 1 Key (1␣)"},{"model":"K6","proto":"fut089","groupId":1,"button_id":137,"argument":0,"slotId":"scene_1","gesture":"long","gestureId":"hold_3s_scene_save","action":"scene_1_hold","triggerType":"native_hardware_hold","isNativeHold":true,"label":"K6 Scene 1 Key (1␣) (Hold 3s)"},{"model":"U1","proto":"fut089","groupId":3,"button_id":9,"argument":0,"slotId":"scene_1","gesture":"single","gestureId":"short_recall_scene","action":"scene_1","triggerType":"discrete_trigger","isNativeHold":false,"label":"U1 Scene 1 Key"},{"model":"U1","proto":"fut089","groupId":3,"button_id":137,"argument":0,"slotId":"scene_1","gesture":"long","gestureId":"hold_save_scene","action":"scene_1_hold","triggerType":"native_hardware_hold","isNativeHold":true,"label":"U1 Scene 1 Key (Hold 3s)"},{"model":"U1","proto":"fut089","groupId":3,"button_id":9,"argument":1,"slotId":"scene_2","gesture":"single","gestureId":"short_recall_scene","action":"scene_2","triggerType":"discrete_trigger","isNativeHold":false,"label":"U1 Scene 2 Key"},{"model":"U1","proto":"fut089","groupId":3,"button_id":137,"argument":1,"slotId":"scene_2","gesture":"long","gestureId":"hold_save_scene","action":"scene_2_hold","triggerType":"native_hardware_hold","isNativeHold":true,"label":"U1 Scene 2 Key (Hold 3s)"},{"model":"U1","proto":"fut089","groupId":3,"button_id":9,"argument":2,"slotId":"scene_3","gesture":"single","gestureId":"short_recall_scene","action":"scene_3","triggerType":"discrete_trigger","isNativeHold":false,"label":"U1 Scene 3 Key"},{"model":"U1","proto":"fut089","groupId":3,"button_id":137,"argument":2,"slotId":"scene_3","gesture":"long","gestureId":"hold_save_scene","action":"scene_3_hold","triggerType":"native_hardware_hold","isNativeHold":true,"label":"U1 Scene 3 Key (Hold 3s)"},{"model":"U2","proto":"fut089","groupId":3,"button_id":9,"argument":0,"slotId":"scene_1","gesture":"single","gestureId":"short_recall_scene","action":"scene_1","triggerType":"discrete_trigger","isNativeHold":false,"label":"U2 Scene 1 Key"},{"model":"U2","proto":"fut089","groupId":3,"button_id":137,"argument":0,"slotId":"scene_1","gesture":"long","gestureId":"hold_save_scene","action":"scene_1_hold","triggerType":"native_hardware_hold","isNativeHold":true,"label":"U2 Scene 1 Key (Hold 3s)"},{"model":"U2","proto":"fut089","groupId":3,"button_id":9,"argument":1,"slotId":"scene_2","gesture":"single","gestureId":"short_recall_scene","action":"scene_2","triggerType":"discrete_trigger","isNativeHold":false,"label":"U2 Scene 2 Key"},{"model":"U2","proto":"fut089","groupId":3,"button_id":137,"argument":1,"slotId":"scene_2","gesture":"long","gestureId":"hold_save_scene","action":"scene_2_hold","triggerType":"native_hardware_hold","isNativeHold":true,"label":"U2 Scene 2 Key (Hold 3s)"},{"model":"U2","proto":"fut089","groupId":3,"button_id":9,"argument":2,"slotId":"scene_3","gesture":"single","gestureId":"short_recall_scene","action":"scene_3","triggerType":"discrete_trigger","isNativeHold":false,"label":"U2 Scene 3 Key"},{"model":"U2","proto":"fut089","groupId":3,"button_id":137,"argument":2,"slotId":"scene_3","gesture":"long","gestureId":"hold_save_scene","action":"scene_3_hold","triggerType":"native_hardware_hold","isNativeHold":true,"label":"U2 Scene 3 Key (Hold 3s)"},{"model":"Y1","proto":"fut089","groupId":3,"button_id":9,"argument":0,"slotId":"scene","gesture":"single","gestureId":"short_recall_scene","action":"scene_1","triggerType":"discrete_trigger","isNativeHold":false,"label":"Y1 Scene Keys (1..3)"},{"model":"Y1","proto":"fut089","groupId":3,"button_id":137,"argument":0,"slotId":"scene","gesture":"long","gestureId":"hold_save_scene","action":"scene_1_hold","triggerType":"native_hardware_hold","isNativeHold":true,"label":"Y1 Scene Keys (1..3) (Hold 3s)"},{"model":"Y2","proto":"fut089","groupId":3,"button_id":9,"argument":0,"slotId":"scene","gesture":"single","gestureId":"short_recall_scene","action":"scene_1","triggerType":"discrete_trigger","isNativeHold":false,"label":"Y2 Scene Keys (1..3)"},{"model":"Y2","proto":"fut089","groupId":3,"button_id":137,"argument":0,"slotId":"scene","gesture":"long","gestureId":"hold_save_scene","action":"scene_1_hold","triggerType":"native_hardware_hold","isNativeHold":true,"label":"Y2 Scene Keys (1..3) (Hold 3s)"},{"model":"FUT088","proto":"fut089","groupId":1,"button_id":17,"argument":19,"slotId":"mode_speed_down","gesture":"long","gestureId":"hold_2s_60s_timer","action":"delay_off_60s","aliasAction":"mode_speed_down_hold","triggerType":"native_hardware_hold","isNativeHold":true,"label":"FUT088 S− (Defensive 60s Off Timer)"}];
  var CERTIFIED_REMOTE_PROFILES = {};
  Object.keys(CERTIFIED_HARDWARE_PHYSICS).forEach(function (k) {
    var cp = CERTIFIED_HARDWARE_PHYSICS[k];
    CERTIFIED_REMOTE_PROFILES[k] = {
      model: k, rfCertified: true, confirmedProto: cp.p, certifiedVia: cp.via || null,
      companionHexIds: cp.cx ? [{ xor: cp.cx }] : [],
      wireSignatureHints: { proto: cp.p, groupIds: cp.z || [1], buttonIds: cp.b || [] },
      lightingRules: { activeZones: cp.z || [1], colorCapabilities: { mode: cp.m || 'cct_only' } },
      flags: cp.flags || []
    };
  });
  // === END CERTIFIED_REMOTE_PROFILES ===

  function getCertifiedProfile(modelOrId) {
    var id = typeof modelOrId === 'string' ? modelOrId : (modelOrId && (modelOrId.baseId || modelOrId.base || modelOrId.id || modelOrId.modelCode || modelOrId.visual_model));
    if (!id) return null;
    var key = String(id).toUpperCase().replace(/^CUST_/, '').replace(/-B$/, '');
    if (CERTIFIED_REMOTE_PROFILES[key]) return CERTIFIED_REMOTE_PROFILES[key];
    var rawKey = String(id).toUpperCase().replace(/^CUST_/, '');
    if (CERTIFIED_REMOTE_PROFILES[rawKey]) return CERTIFIED_REMOTE_PROFILES[rawKey];
    return null;
  }

  function getPcbFamilySiblings(modelOrId) {
    if (!modelOrId) return [];
    var m = typeof modelOrId === 'string'
      ? MODELS.find(function (x) { return String(x.id).toUpperCase() === String(modelOrId).toUpperCase(); })
      : modelOrId;
    if (!m || !m.pcbFamily) return [];
    return MODELS.filter(function (x) { return x && !x.isCustom && x.pcbFamily === m.pcbFamily; });
  }

  function isRfCertified(modelOrId) {
    return Boolean(getCertifiedProfile(modelOrId));
  }

  /* === MIBOXER_CUE_ENGINE_V1 === */
  var MIBOXER_CUE_REGISTRY = (function () {
    var R = {};
    var rows = [
      ['button_tap_on',     'buttons',   'Button On',        '按键开启',       ['triangle',1180,2200,.038,.26,{hp:620,ch:340}],  ['sine',1320,1920,.058,.2],           12],
      ['button_tap_off',    'buttons',   'Button Off',       '按键关闭',       ['triangle',760,360,.044,.25,{hp:240,ch:260}],    ['sine',860,480,.062,.18],            10],
      ['button_double_push','buttons',   'Double Push (2×)', '双击 (2×)',      ['sine',1220,1880,.034,.24,{n:2,gap:.055}],      ['sine',1560,2180,.044,.18,{n:2,gap:.055}], [10,30,14]],
      ['button_hold_charge','buttons',   'Hold Charge',      '长按蓄力',       ['sine',340,760,.24,.11],                         ['sine',460,920,.26,.09],             0],
      ['button_hold_latch', 'buttons',   'Hold Latch',       '长按锁定',       ['triangle',280,150,.09,.28,{ch:1120}],           ['sine',720,1180,.11,.2,{ch:1480}],   [28]],
      ['zone_latch_pip',    'toggles',   'Zone Latch Pip',   '分区锁定音',     ['triangle',1150,2050,.032,.26,{pm:1,ch:380}],  ['sine',1080,1480,.044,.2,{pm:1}],    8],
      ['mode_step_cycle',   'toggles',   'Mode Step Cycle',  '模式步进',       ['triangle',780,1240,.036,.24,{pm:1}],            ['sine',980,1420,.048,.19,{pm:1}],    11],
      ['dial_free_cw',      'rotary',    'Free Turn CW (+)', '轻转顺时针 (+)', ['square',1920,1120,.01,.2,{hp:1100,thr:28}],     ['sine',2150,1520,.016,.15,{thr:28}], 5],
      ['dial_free_ccw',     'rotary',    'Free Turn CCW (−)','轻转逆时针 (−)', ['square',1480,860,.01,.2,{hp:900,thr:28}],       ['sine',1680,1180,.016,.15,{thr:28}], 5],
      ['dial_push_engage',  'rotary',    'Push & Turn In',   '按下旋钮接合',   ['triangle',380,180,.05,.28],                     ['sine',480,280,.058,.22],            [18]],
      ['dial_push_cw',      'rotary',    'Push-Turn CW (+)', '按转顺时针 (+)', ['triangle',860,420,.02,.25,{thr:28}],            ['sine',980,620,.024,.19,{thr:28}],   10],
      ['dial_push_ccw',     'rotary',    'Push-Turn CCW (−)','按转逆时针 (−)', ['triangle',640,320,.02,.25,{thr:28}],            ['sine',780,480,.024,.19,{thr:28}],   10],
      ['dial_push_release', 'rotary',    'Push-Turn Release','按转松开回弹',   ['triangle',420,760,.034,.22],                    ['sine',620,980,.04,.16],             7],
      ['slider_scrub_tick', 'sliders',   'Slider Micro-Tick','滑条微刻度音',   ['sine',1540,1220,.012,.14,{thr:36,pm:1}],        ['sine',1840,1580,.014,.12,{thr:36,pm:1}], 4],
      ['wheel_hue_tick',    'sliders',   'Color Wheel Tick', '色环刻度音',     ['sine',1060,1320,.014,.15,{thr:36}],             ['sine',1320,1620,.016,.13,{thr:36}], 4],
      ['slider_rail_limit', 'sliders',   'Min / Max Stop',   '最小/最大限位',  ['triangle',280,140,.06,.26,{thr:140}],           ['sine',380,210,.07,.2,{thr:140}],    [16]],
      ['temp_mode_arm',     'temp_mode', '3s Mode Armed',    '3秒模式开启',    ['sine',760,1180,.068,.22,{n:2,gap:.075,up:1}],   ['sine',960,1480,.082,.19,{n:2,gap:.075,up:1}], [10,24,14]],
      ['temp_mode_tick',    'temp_mode', '3s Timer Tick',    '倒计时滴答音',   ['sine',1680,1280,.018,.12],                      ['sine',1960,1580,.02,.1],            3],
      ['temp_mode_revert',  'temp_mode', '3s Mode Revert',   '模式自动复原',   ['sine',940,620,.078,.22,{n:2,gap:.08,dn:1}],     ['sine',1120,740,.092,.18,{n:2,gap:.08,dn:1}], [12,22,8]]
    ];
    function mk(a) { return Object.assign({ w: a[0], f0: a[1], f1: a[2], d: a[3], g: a[4] }, a[5]); }
    rows.forEach(function (r) {
      R[r[0]] = { id: r[0], category: r[1], labelEn: r[2], labelZh: r[3], defaultRecipe: mk(r[4]), glassRecipe: mk(r[5]), hapticMs: r[6], customAudioUrl: null };
    });
    return R;
  })();

  var MiBoxerCueEngine = (function () {
    var PK = 'mlrs_cue_profile_v1', CK = 'mlrs_custom_cues_v1', PROFS = ['mechanical', 'glass', 'haptic_only', 'mute'];
    var CATS = [['buttons','Buttons & Hold','按键与长按'],['toggles','Toggles & Zones','切换与分区'],['rotary','Free Turn vs. Push & Turn','轻转与按压旋转'],['sliders','Sliders & Rail Limits','滑条与限位'],['temp_mode','3s Special Mode Timer','3秒临时模式计时']];
    var profile = 'mechanical', customCues = {}, ctx = null, gestured = false, bufCache = {}, lastMs = {}, hist = [], lsns = [], iosSw = null;
    try {
      var sp = root.localStorage && root.localStorage.getItem(PK);
      if (sp && PROFS.indexOf(sp) >= 0) profile = sp;
      var sc = root.localStorage && root.localStorage.getItem(CK);
      if (sc) customCues = JSON.parse(sc) || {};
    } catch (_) {}
    function hasAct() { try { return gestured || Boolean(typeof navigator !== 'undefined' && navigator.userActivation && navigator.userActivation.hasBeenActive); } catch (_) { return gestured; } }
    function ac() { if (!hasAct()) return null; if (!ctx) try { var A = root.AudioContext || root.webkitAudioContext; if (A) ctx = new A(); } catch (_) {} return ctx; }
    function unlock(ev) { if (ev && ev.isTrusted) gestured = true; if (ctx && ctx.state === 'suspended' && ctx.resume) try { ctx.resume().catch(function () {}); } catch (_) {} }
    if (typeof document !== 'undefined' && document.addEventListener) ['pointerdown','touchstart','keydown'].forEach(function (e) { try { document.addEventListener(e, unlock, { passive: true, capture: true }); } catch (_) {} });
    function hap(pat) {
      if (!pat || profile === 'mute') return;
      try {
        if (typeof navigator !== 'undefined' && navigator.vibrate) { navigator.vibrate(pat); return; }
        if (typeof document !== 'undefined' && document.body && ('ontouchstart' in root || (navigator && navigator.maxTouchPoints > 0))) {
          if (!iosSw) { var l = document.createElement('label'), i = document.createElement('input'); l.setAttribute('aria-hidden','true'); l.style.cssText='position:fixed;left:-9999px;opacity:0;pointer-events:none'; i.type='checkbox'; i.setAttribute('switch',''); i.tabIndex=-1; l.appendChild(i); document.body.appendChild(l); iosSw = l; }
          iosSw.click();
        }
      } catch (_) {}
    }
    function runWhenReady(fn) {
      var c = ac(); if (!c) return;
      if (c.state === 'running') { fn(c); return; }
      var t0 = Date.now();
      if (c.resume) {
        try {
          c.resume().then(function () {
            if (Date.now() - t0 <= 250 && c.state === 'running') fn(c);
          }).catch(function () {});
        } catch (_) {}
      }
    }
    function synth(r, o) {
      runWhenReady(function (c) {
        try {
          var now = c.currentTime + .002, pm = 1, n = r.n || 1, gap = r.gap || .05;
          if (r.pm && o && Number.isFinite(+o.stepIndex)) pm = .84 + Math.max(0, Math.min(Math.max(2, +o.stepCount || 8), +o.stepIndex)) / Math.max(2, +o.stepCount || 8) * .44;
          else if (o && Number.isFinite(+o.hueDeg)) pm = .88 + ((+o.hueDeg % 360 + 360) % 360) / 360 * .36;
          else if (o && Number.isFinite(+o.valuePct)) pm = .9 + Math.max(0, Math.min(100, +o.valuePct)) / 100 * .28;
          for (var i = 0; i < n; i++) {
            var t = now + i * gap, d = +(r.d || .035), m = pm * (r.up && i ? 1.5 : r.dn && i ? .68 : 1);
            var os = c.createOscillator(), g = c.createGain();
            os.type = r.w || 'sine';
            os.frequency.setValueAtTime(Math.max(40, +(r.freq || r.f0 || 880) * m), t);
            os.frequency.exponentialRampToValueAtTime(Math.max(40, +(r.f1 || r.f0 * .8 || 660) * m), t + d);
            g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(+(r.g || .2), t + Math.min(.004, d * .25)); g.gain.exponentialRampToValueAtTime(.0001, t + d);
            if (r.hp) { var fl = c.createBiquadFilter(); fl.type = 'highpass'; fl.frequency.setValueAtTime(r.hp, t); os.connect(fl); fl.connect(g); } else os.connect(g);
            g.connect(c.destination); os.start(t); os.stop(t + d + .015);
          }
          if (r.ch) { var o2 = c.createOscillator(), g2 = c.createGain(); o2.frequency.setValueAtTime(r.ch, now + .014); g2.gain.setValueAtTime(.0001, now + .014); g2.gain.linearRampToValueAtTime(.14, now + .02); g2.gain.exponentialRampToValueAtTime(.0001, now + .14); o2.connect(g2); g2.connect(c.destination); o2.start(now + .014); o2.stop(now + .16); }
        } catch (_) {}
      });
    }
    function playUrl(u, fb, o) {
      if (!u) { synth(fb, o); return; }
      runWhenReady(function (c) {
        try {
          if (bufCache[u]) { var b = c.createBufferSource(); b.buffer = bufCache[u]; b.connect(c.destination); b.start(); return; }
          fetch(u).then(function (r) { return r.arrayBuffer(); }).then(function (ab) { return c.decodeAudioData(ab); }).then(function (bf) { bufCache[u] = bf; var b = c.createBufferSource(); b.buffer = bf; b.connect(c.destination); b.start(); }).catch(function () { synth(fb, o); });
        } catch (_) { synth(fb, o); }
      });
    }
    function emit(dt) {
      lsns.forEach(function (f) { try { f(dt); } catch (_) {} });
      try {
        if (typeof CustomEvent === 'function' && root.dispatchEvent) {
          root.dispatchEvent(new CustomEvent('mlrs-cue', { detail: dt }));
          if (dt && dt.cueId) {
            var regE = MIBOXER_CUE_REGISTRY[dt.cueId];
            root.dispatchEvent(new CustomEvent('mlrs:cue-played', { detail: { cueId: dt.cueId, label: (regE && regE.labelEn) || dt.cueId, opts: dt.opts || {}, profile: dt.profile || profile } }));
          }
        }
      } catch (_) {}
    }
    function getRegistry() { var o = {}; Object.keys(MIBOXER_CUE_REGISTRY).forEach(function (k) { o[k] = Object.assign({}, MIBOXER_CUE_REGISTRY[k], customCues[k] || null); }); return o; }
    function getProfileMeta(p, zh) {
      p = p || profile;
      return p === 'glass' ? { id: p, icon: '✨', short: zh ? '晶润' : 'Glass', label: zh ? '晶润玻璃音' : 'Crystal Glass' }
        : p === 'haptic_only' ? { id: p, icon: '📳', short: zh ? '震动' : 'Haptics', label: zh ? '仅触感震动' : 'Haptics Only' }
        : p === 'mute' ? { id: p, icon: '🔇', short: zh ? '静音' : 'Mute', label: zh ? '静音' : 'Mute' }
        : { id: 'mechanical', icon: '🔊', short: zh ? '机械' : 'Tactile', label: zh ? '机械触感音' : 'Tactile Mechanical' };
    }
    function play(id, o) {
      var b = MIBOXER_CUE_REGISTRY[id]; if (!b) return false;
      var ov = customCues[id] || {}, rec = Object.assign({}, profile === 'glass' ? b.glassRecipe : b.defaultRecipe, ov.recipe || ov);
      var op = o || {}, now = Date.now(), gap = +(rec.thr || 0);
      if (op.userGesture) gestured = true;
      if (gap && !op.force && now - (lastMs[id] || 0) < gap) return false;
      lastMs[id] = now;
      var e = { cueId: id, profile: profile, ts: now, opts: op };
      hist.push(e); if (hist.length > 80) hist.shift();
      if (profile !== 'mute') { hap(ov.hapticMs !== undefined ? ov.hapticMs : b.hapticMs); if (profile !== 'haptic_only') { var u = ov.customAudioUrl || b.customAudioUrl; if (u) playUrl(u, rec, op); else synth(rec, op); } }
      emit(e); return true;
    }
    function setProfile(p) {
      if (PROFS.indexOf(p) < 0) return profile;
      profile = p; try { root.localStorage && root.localStorage.setItem(PK, p); } catch (_) {}
      if (typeof document !== 'undefined') document.querySelectorAll('[data-cue-profile-btn="1"]').forEach(function (b) {
        var m = getProfileMeta(p, String(document.documentElement.lang || '').startsWith('zh') || b.getAttribute('data-cue-zh') === '1');
        b.textContent = m.icon + (b.getAttribute('data-cue-compact') === '1' ? '' : ' ' + m.short);
      });
      emit({ type: 'profile', profile: p, ts: Date.now() }); return p;
    }
    function setCustomCue(id, ov) {
      if (!MIBOXER_CUE_REGISTRY[id]) return false;
      if (ov) customCues[id] = Object.assign({}, customCues[id] || {}, ov); else delete customCues[id];
      try { root.localStorage && root.localStorage.setItem(CK, JSON.stringify(customCues)); } catch (_) {}
      return true;
    }
    function resetCustomCues() { customCues = {}; try { root.localStorage && root.localStorage.removeItem(CK); } catch (_) {} }
    function ensureCss() {
      if (typeof document === 'undefined' || document.getElementById('mlrsCueCss')) return;
      var s = document.createElement('style'); s.id = 'mlrsCueCss';
      s.textContent = '.mc-bd{position:fixed;inset:0;z-index:2147483600;background:rgba(15,23,42,.38);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:12px;box-sizing:border-box}'
        + '.mc-dl{width:100%;max-width:min(360px,calc(100vw - 16px));max-height:min(82vh,620px);overflow:auto;border-radius:20px;padding:14px;background:rgba(248,252,255,.97);color:#0f172a;border:1px solid rgba(2,132,199,.32);box-shadow:0 26px 56px -12px rgba(15,23,42,.42);box-sizing:border-box;font:600 12px/1.3 system-ui,sans-serif}'
        + '.mc-pg{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:8px 0 10px}'
        + '.mc-b{appearance:none;min-height:36px;padding:4px 8px;border-radius:12px;font:800 11.5px system-ui,sans-serif;cursor:pointer;border:1px solid rgba(148,163,184,.45);background:#fff;color:#0f172a;white-space:nowrap}'
        + '.mc-b.on{border-color:#0284c7;background:linear-gradient(135deg,#0e7490,#0284c7);color:#fff}'
        + '.mc-r{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:4px 6px;border-radius:10px;background:rgba(224,242,254,.45);border:1px solid rgba(148,163,184,.25);margin-top:4px}'
        + '.mc-t{appearance:none;min-height:28px;padding:2px 9px;border-radius:999px;border:1px solid rgba(2,132,199,.45);background:#fff;color:#0369a1;font:800 11px system-ui,sans-serif;cursor:pointer}'
        + '.mc-hud{position:relative;display:flex;align-items:center;justify-content:space-between;gap:6px;min-height:28px;max-height:32px;padding:0 9px;border-radius:999px;overflow:hidden;box-sizing:border-box;width:100%;font:800 10.5px/1.15 system-ui,sans-serif;backdrop-filter:blur(14px);border:1px solid rgba(2,132,199,.32);background:rgba(240,249,255,.94);color:#0c4a6e}'
        + '.mc-hud>span:first-child{min-width:0;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
        + '.mc-hud.dk{border-color:rgba(56,189,248,.42);background:rgba(15,23,42,.86);color:#e0f2fe}'
        + '.mc-bar{position:absolute;left:0;bottom:0;height:3px;width:0%;background:linear-gradient(90deg,#38bdf8,#0284c7);transition:width 60ms linear;pointer-events:none}'
        + '.mc-sec{display:none;font:800 10px ui-monospace,monospace;font-variant-numeric:tabular-nums;padding:1px 6px;border-radius:999px;background:#0284c7;color:#fff;flex-shrink:0}';
      document.head.appendChild(s);
    }
    function openAuditionPopover(anchor, o) {
      if (typeof document === 'undefined' || !document.body) return null;
      ensureCss();
      var old = document.querySelector('[data-cue-audition-popover="1"]'); if (old) { old.remove(); if (old._a === anchor) return null; }
      var zh = o && typeof o.isZh === 'function' ? o.isZh() : Boolean((o && o.isZh) || String(document.documentElement.lang || '').startsWith('zh'));
      var bd = document.createElement('div'), dl = document.createElement('div'), reg = getRegistry();
      var maxZ = 100040;
      document.querySelectorAll('.w22-bd,.mlrs-modal-backdrop,.mc-bd').forEach(function (x) {
        var zv = parseInt(getComputedStyle(x).zIndex || '0', 10);
        if (Number.isFinite(zv) && zv > maxZ) maxZ = zv;
      });
      bd.className = 'mc-bd'; bd.setAttribute('data-cue-audition-popover', '1'); bd._a = anchor; bd.style.zIndex = String(Math.min(2147483635, maxZ + 60)); dl.className = 'mc-dl';
      dl.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center"><strong>🔊 ' + (zh ? '触感音效与震动' : 'Sound & Haptics') + '</strong><button type="button" class="mc-t" data-cue-close="1">✕</button></div>'
        + '<div class="mc-pg">' + PROFS.map(function (p) { var m = getProfileMeta(p, zh); return '<button type="button" class="mc-b' + (p === profile ? ' on' : '') + '" data-cue-pick-profile="' + p + '">' + m.icon + ' ' + m.label + '</button>'; }).join('') + '</div>'
        + '<div style="color:#0369a1;font-weight:800;border-top:1px solid rgba(148,163,184,.3);padding-top:6px">🎵 ' + (zh ? '试听标准音效库' : 'Audition Cue Registry') + ' (' + Object.keys(reg).length + ')</div>'
        + CATS.map(function (cm) {
          return '<div data-cue-cat="' + cm[0] + '" style="margin-top:7px"><div style="font-size:10px;font-weight:900;color:#0369a1">' + (zh ? cm[2] : cm[1]) + '</div>'
            + Object.keys(reg).filter(function (k) { return reg[k].category === cm[0]; }).map(function (k) { return '<div class="mc-r"><span>' + (zh ? reg[k].labelZh : reg[k].labelEn) + '</span><button type="button" class="mc-t" data-cue-test="' + k + '">▶ Test</button></div>'; }).join('') + '</div>';
        }).join('');
      bd.appendChild(dl); bd.onclick = function (e) { if (e.target === bd) bd.remove(); };
      dl.querySelector('[data-cue-close="1"]').onclick = function () { bd.remove(); };
      dl.querySelectorAll('[data-cue-pick-profile]').forEach(function (b) { b.onclick = function () { var nx = b.getAttribute('data-cue-pick-profile'); setProfile(nx); play(nx === 'glass' ? 'temp_mode_arm' : 'button_tap_on', { force: true }); dl.querySelectorAll('[data-cue-pick-profile]').forEach(function (x) { x.classList.toggle('on', x.getAttribute('data-cue-pick-profile') === nx); }); }; });
      dl.querySelectorAll('[data-cue-test]').forEach(function (b) { b.onclick = function () { play(b.getAttribute('data-cue-test'), { force: true, stepIndex: 2, stepCount: 6 }); }; });
      document.body.appendChild(bd); return bd;
    }
    function createActionHud(host, o) {
      if (!host || typeof document === 'undefined') return null;
      ensureCss(); o = o || {};
      var zhFn = typeof o.isZh === 'function' ? o.isZh : function () { return Boolean(o.isZh); };
      var el = document.createElement('div');
      el.className = 'mc-hud' + (o.dark ? ' dk' : ''); el.setAttribute('data-virtual-action-hud', '1');
      el.innerHTML = '<span data-hud-text="1">' + (zhFn() ? '就绪' : 'Ready') + '</span>'
        + '<span class="mc-sec" data-hud-countdown-sec="1"></span>'
        + (o.showProfileBtn !== false ? '<button type="button" class="mc-t" data-cue-profile-btn="1" data-cue-compact="1">' + getProfileMeta(profile, zhFn()).icon + '</button>' : '')
        + '<div class="mc-bar" data-hud-countdown-bar="1"></div>';
      host.innerHTML = ''; host.appendChild(el);
      var tE = el.querySelector('[data-hud-text="1"]'), sE = el.querySelector('[data-hud-countdown-sec="1"]'), bE = el.querySelector('[data-hud-countdown-bar="1"]'), pB = el.querySelector('[data-cue-profile-btn="1"]');
      if (pB) pB.onclick = function (e) { e.stopPropagation(); openAuditionPopover(pB, { isZh: zhFn }); };
      var tm = null, end = 0, dur = 3000, rev = '';
      function stop() { if (tm) { clearInterval(tm); tm = null; } }
      function syncProfileBtn() { if (pB) { var m = getProfileMeta(profile, zhFn()); pB.textContent = m.icon; pB.title = m.label; } }
      function show(tx) { if (tE) tE.textContent = String(tx || ''); }
      function startCountdown(ms, lbl, rLbl) {
        stop(); dur = Math.max(400, +(ms || 3000)); end = Date.now() + dur; rev = rLbl || (zhFn() ? '↩ 默认亮度模式' : '↩ Default Brightness Mode');
        if (sE) sE.style.display = 'inline-flex';
        function tk() { var rem = Math.max(0, end - Date.now()); if (bE) bE.style.width = (rem / dur * 100).toFixed(1) + '%'; if (sE) sE.textContent = (rem / 1000).toFixed(1) + 's'; if (tE && lbl) tE.textContent = lbl; if (!rem) { stop(); if (sE) sE.style.display = 'none'; if (bE) bE.style.width = '0%'; if (tE) tE.textContent = rev; } }
        tk(); tm = setInterval(tk, 60);
      }
      function clearCountdown(rt) { stop(); if (sE) sE.style.display = 'none'; if (bE) bE.style.width = '0%'; if (rt && tE) tE.textContent = rt; }
      return { el: el, show: show, startCountdown: startCountdown, clearCountdown: clearCountdown, syncProfileBtn: syncProfileBtn, destroy: function () { stop(); el.remove(); } };
    }
    return { play: play, getRegistry: getRegistry, getProfile: function () { return profile; }, setProfile: setProfile, setCustomCue: setCustomCue, resetCustomCues: resetCustomCues, unlock: unlock, getHistory: function () { return hist.slice(); }, clearHistory: function () { hist = []; }, onCue: function (f) { if (typeof f === 'function') lsns.push(f); return function () { lsns = lsns.filter(function (x) { return x !== f; }); }; }, getProfileMeta: getProfileMeta, openAuditionPopover: openAuditionPopover, createActionHud: createActionHud };
  })();
  root.MIBOXER_CUE_REGISTRY = MIBOXER_CUE_REGISTRY;
  root.MiBoxerCueEngine = MiBoxerCueEngine;
  /* === END MIBOXER_CUE_ENGINE_V1 === */

  /* === MIBOXER_ROTARY_PROFILES_V1 === */
  var MIBOXER_ROTARY_PROFILES = {
    detentsPerRev: 24,
    tempModeTimeoutMs: 3000,
    screenSleepMs: 3000,
    k6DisplayFormats: { bri: '0..100%', cct: '18..100 (×100K)', rgb: '0..359', sat: '0..100%', mode: 'P01..P09', speed: 'S-1..S-9', scene: 'S-1..S-4' },
    k6HueCalibration: [
      { deg: 0,   label: 'Red',                hex: '#ef4444' },
      { deg: 30,  label: 'Orange',             hex: '#f97316' },
      { deg: 90,  label: 'Yellow/Light Green', hex: '#a3e635' },
      { deg: 150, label: 'Green',              hex: '#22c55e' },
      { deg: 210, label: 'Blue',               hex: '#3b82f6' },
      { deg: 270, label: 'Dark Blue',          hex: '#1d4ed8' },
      { deg: 330, label: 'Purple',             hex: '#a855f7' }
    ],
    k6HueToColor: function (deg) {
      var d = ((Number(deg) || 0) % 360 + 360) % 360;
      var stops = [
        [0, [239,68,68]], [30, [249,115,22]], [90, [163,230,53]], [150, [34,197,94]],
        [210, [59,130,246]], [270, [29,78,216]], [330, [168,85,247]], [360, [239,68,68]]
      ];
      for (var i = 0; i < stops.length - 1; i++) {
        var a = stops[i], b = stops[i + 1];
        if (d >= a[0] && d <= b[0]) {
          var t = (d - a[0]) / Math.max(0.001, b[0] - a[0]);
          var r = Math.round(a[1][0] + (b[1][0] - a[1][0]) * t);
          var g = Math.round(a[1][1] + (b[1][1] - a[1][1]) * t);
          var bl = Math.round(a[1][2] + (b[1][2] - a[1][2]) * t);
          return '#' + [r, g, bl].map(function (v) { return v.toString(16).padStart(2, '0'); }).join('');
        }
      }
      return '#ef4444';
    },
    models: {
      K6:     { t: 'outer', m: ['brightness','cct','hue','saturation','mode'], temp: 'none',          night: true,  wrap: true,  sleep: 3000, detentsPerRev: 24, degPerStep: 15.0, degPerPct: 3.0 },
      K5:     { t: 'outer', m: ['brightness','cct'],                           temp: 'none',          night: true,  wrap: false, sleep: 3000, detentsPerRev: 24, degPerStep: 15.0, degPerPct: 3.0 },
      K0S:    { t: 'cap',   m: ['brightness','cct'],                           temp: 'short_press',   night: true,  wrap: false, detentsPerRev: 30, degPerStep: 12.0, degPerPct: 2.4 },
      K0:     { t: 'cap',   m: ['brightness','cct'],                           temp: 'long_press_on', night: true,  wrap: false, detentsPerRev: 30, degPerStep: 12.0, degPerPct: 2.4 },
      K1:     { t: 'cap',   m: ['brightness','cct'],                           temp: 'long_press_on', night: true,  wrap: false, detentsPerRev: 30, degPerStep: 12.0, degPerPct: 2.4 },
      K2:     { t: 'cap',   m: ['brightness','cct'],                           temp: 'long_press_on', night: true,  wrap: false, detentsPerRev: 24, degPerStep: 15.0, degPerPct: 3.0 },
      K3:     { t: 'cap',   m: ['brightness','cct'],                           temp: 'long_press_on', night: false, wrap: false, detentsPerRev: 24, degPerStep: 15.0, degPerPct: 3.0 },
      FUT087: { t: 'cap',   m: ['brightness'],                                 temp: 'long_press_on', night: true,  wrap: false, detentsPerRev: 24, degPerStep: 15.0, degPerPct: 3.0 }
    }
  };
  function _getRotaryProfile(id) {
    var k = String(id || '').toUpperCase().replace(/-B$|-W$|S$/,'');
    var exact = String(id || '').toUpperCase();
    return MIBOXER_ROTARY_PROFILES.models[exact] || MIBOXER_ROTARY_PROFILES.models[k] || null;
  }
  function getRotaryDetentsPerRev(id) {
    var exact = String(id || '').toUpperCase().replace(/-B$|-W$/,'');
    if (exact === 'K0' || exact === 'K0S' || exact === 'K1') return 30;
    var p = _getRotaryProfile(id);
    return (p && p.detentsPerRev) ? Number(p.detentsPerRev) : (MIBOXER_ROTARY_PROFILES.detentsPerRev || 24);
  }
  function getRotaryDegPerStep(id) {
    return 360 / getRotaryDetentsPerRev(id);
  }
  function getRotaryDegPerPct(id) {
    return getRotaryDegPerStep(id) / 5.0;
  }
  function attachCircularRotaryTwist(svgEl, opts) {
    if (!svgEl || typeof svgEl.querySelector !== 'function') return null;
    var o = opts || {};
    var mc = String(o.modelId || (o.vsm && o.vsm.model) || '').toUpperCase();
    var isOuter = /^(K5|K6)(-B|-W)?$/.test(mc);
    var rotEl = isOuter
      ? svgEl.querySelector('[data-rotary-ring="1"], [data-rotary-ring="outer"], [data-k6-outer-ring="1"]')
      : svgEl.querySelector('[data-rotary-knob="cap"], [data-rotary-knob-puck="1"]');
    if (!rotEl) return null;
    var faceEl = svgEl.querySelector('[data-rotary-face="stationary"]');
    if (faceEl) faceEl.style.transform = 'rotate(0deg)';
    var stepDeg = getRotaryDegPerStep(mc);
    var deg = Number(svgEl.getAttribute('data-rotary-angle') || 0) || 0;
    var acc = 0, active = false, twisting = false, pid = null, x0 = 0, y0 = 0, lx = 0, ly = 0, la = 0, supT = null;
    var isKFaceBtn = function (t) { return isOuter && faceEl && t && faceEl.contains(t) && t.closest && t.closest('.mbx-hit'); };
    var getCtr = function () { var r = rotEl.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, rad: Math.max(24, r.width / 2) }; };
    var emitStep = function (dir) { if (typeof o.onStep === 'function') o.onStep(dir, deg); };
    var applyDeg = function (d) { deg = d; rotEl.style.transform = 'rotate(' + deg.toFixed(1) + 'deg)'; svgEl.setAttribute('data-rotary-angle', String(Math.round(deg))); if (faceEl) faceEl.style.transform = 'rotate(0deg)'; };
    var onDown = function (ev) {
      if (ev.button !== undefined && ev.button !== 0) return;
      if (isKFaceBtn(ev.target)) return;
      try { if (root.MiBoxerCueEngine && typeof root.MiBoxerCueEngine.unlock === 'function') root.MiBoxerCueEngine.unlock(ev); } catch (_) {}
      var c = getCtr();
      active = true; twisting = false; pid = ev.pointerId; x0 = lx = ev.clientX; y0 = ly = ev.clientY;
      la = Math.atan2(ev.clientY - c.y, ev.clientX - c.x) * 180 / Math.PI;
      acc = 0;
    };
    var onMove = function (ev) {
      if (!active || (pid !== null && ev.pointerId !== pid)) return;
      var dist = Math.hypot(ev.clientX - x0, ev.clientY - y0);
      if (!twisting) {
        if (dist < 6) return;
        twisting = true;
        svgEl.setAttribute('data-rotary-twisting', '1');
        try { svgEl.querySelectorAll('[data-puck-id="ui_btn"]').forEach(function (x) { x.remove(); }); } catch (_) {}
        rotEl.style.transition = 'none';
        try { if (rotEl.setPointerCapture && ev.pointerId !== undefined) rotEl.setPointerCapture(ev.pointerId); } catch (_) {}
      }
      if (ev.cancelable) ev.preventDefault();
      var c = getCtr(), rNow = Math.hypot(ev.clientX - c.x, ev.clientY - c.y), dAng = 0;
      if (rNow < c.rad * 0.24) {
        dAng = ((ev.clientX - lx) * 0.85 - (ev.clientY - ly) * 0.45);
      } else {
        var ca = Math.atan2(ev.clientY - c.y, ev.clientX - c.x) * 180 / Math.PI;
        dAng = ca - la;
        if (dAng > 180) dAng -= 360;
        if (dAng < -180) dAng += 360;
        la = ca;
      }
      lx = ev.clientX; ly = ev.clientY;
      applyDeg(deg + dAng);
      acc += dAng;
      while (Math.abs(acc) >= stepDeg) { var dir = acc > 0 ? 1 : -1; acc -= dir * stepDeg; emitStep(dir); }
    };
    var onUp = function (ev) {
      if (!active) return;
      active = false; pid = null;
      rotEl.style.transition = 'transform 0.12s ease-out';
      svgEl.removeAttribute('data-rotary-twisting');
      if (twisting) {
        twisting = false;
        svgEl.setAttribute('data-rotary-suppress-click', '1');
        clearTimeout(supT);
        supT = setTimeout(function () { svgEl.removeAttribute('data-rotary-suppress-click'); }, 220);
      }
      try { if (rotEl.hasPointerCapture && ev.pointerId !== undefined && rotEl.hasPointerCapture(ev.pointerId)) rotEl.releasePointerCapture(ev.pointerId); } catch (_) {}
    };
    var onWheel = function (ev) {
      ev.preventDefault();
      var dir = ev.deltaY < 0 ? 1 : -1;
      applyDeg(deg + dir * stepDeg);
      emitStep(dir);
    };
    rotEl.style.touchAction = 'none';
    rotEl.addEventListener('pointerdown', onDown);
    if (typeof window !== 'undefined') {
      window.addEventListener('pointermove', onMove, { passive: false });
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    }
    rotEl.addEventListener('wheel', onWheel, { passive: false });
    return {
      rotEl: rotEl,
      getAngle: function () { return deg; },
      setAngle: applyDeg,
      destroy: function () {
        clearTimeout(supT);
        rotEl.removeEventListener('pointerdown', onDown);
        rotEl.removeEventListener('wheel', onWheel);
        if (typeof window !== 'undefined') {
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
          window.removeEventListener('pointercancel', onUp);
        }
      }
    };
  }
  root.MIBOXER_ROTARY_PROFILES = MIBOXER_ROTARY_PROFILES;
  /* === END MIBOXER_ROTARY_PROFILES_V1 === */

  /* === VIRTUAL_REMOTE_STATE_MACHINE_V1 === */
  function createVirtualRemoteStateMachine(modelOrId, opts) {
    var cfg = opts || {};
    var mc = String(typeof modelOrId === 'string' ? modelOrId : ((modelOrId && (modelOrId.baseModel || modelOrId.base || modelOrId.id)) || '')).toUpperCase();
    var mObj = MODELS.find(function (x) { return String(x.id).toUpperCase() === mc; }) || EXCLUDED_SPI_MODELS[mc] || {};
    var isB8 = /^B8(-B)?$/.test(mc);
    var isB3 = /^B3(-B)?$/.test(mc);
    var isFut100 = mc === 'FUT100';
    var isC12 = mc === 'C12';
    var isK5 = mc === 'K5';
    var isK6 = /^K6(-B)?$/.test(mc);
    var isK6OrK5 = isK5 || isK6;
    var isK0S = mc === 'K0S';
    var isK0 = mc === 'K0';
    var isK1 = /^K1(-B)?$/.test(mc);
    var isFut087 = /^FUT087(-B)?$/.test(mc);
    var isK3Family = /^K3(P|S)?$/.test(mc);
    var isK3S = mc === 'K3S';
    var isS2 = /^S2(-[WB]|W\+)$/.test(mc);
    var isS1 = /^S1(-[WB]|W\+)$/.test(mc);
    var isFut006 = mc === 'FUT006';
    var isFut007 = /^FUT007(-B)?$/.test(mc);
    var isK2Family = /^K2(S)?(-B)?$/.test(mc);
    var isC3 = mc === 'C3';
    var isC3P = mc === 'C3P';
    var isC4 = mc === 'C4';
    var isFut092 = /^FUT092(-B)?$/.test(mc);
    var isB4 = /^B4(-B)?$/.test(mc);
    var isU3 = mc === 'U3';
    var isFut095_096 = /^FUT09(5|6)(-B)?$/.test(mc);
    var isU1U2 = /^U[12]$/.test(mc);
    var isPush3 = /^PUSH3(-2)?$/.test(mc);

    var setT = cfg.setTimeoutFn || (typeof setTimeout === 'function' ? function (fn, ms) { return setTimeout(fn, ms); } : function () { return null; });
    var clrT = cfg.clearTimeoutFn || (typeof clearTimeout === 'function' ? function (id) { return clearTimeout(id); } : function () {});
    var setI = cfg.setIntervalFn || (typeof setInterval === 'function' ? function (fn, ms) { return setInterval(fn, ms); } : function () { return null; });
    var clrI = cfg.clearIntervalFn || (typeof clearInterval === 'function' ? function (id) { return clearInterval(id); } : function () {});
    var onEmit = typeof cfg.onEmit === 'function' ? cfg.onEmit : function () {};
    var onStateChange = typeof cfg.onStateChange === 'function' ? cfg.onStateChange : function () {};
    var svgEl = cfg.svgEl || null;

    var state = {
      model: mc,
      activeZone: isPush3 && mc === 'PUSH3' ? 2 : (isK5 ? 1 : 1),
      bank: 0,
      isOn: cfg.initialOn !== undefined ? Boolean(cfg.initialOn) : false,
      panelMode: 'zone', // 'zone' | 'scene' (C12, K5)
      ringMode: 'brightness', // 'brightness' | 'cct' | 'hue' | 'saturation'
      colorOrWhiteMode: isU3 ? 'white' : (isFut095_096 ? 'color' : 'white'),
      brightness: 100,
      kelvin: 4000,
      minKelvin: Number(cfg.minKelvin || 1800),
      maxKelvin: Number(cfg.maxKelvin || 10000),
      hue: 0,
      saturation: 100,
      scene: 0,
      dynamicMode: 1,
      dynamicSpeed: 5,
      screenSleeping: false,
      cctBlink: false,
      dialAngleDeg: 0,
      countdownSec: 0,
      ledColor: isC4 ? '#22c55e' : (isC3 ? '#0ea5e9' : null),
      ledText: isK6OrK5 ? '100%' : null,
      lastHint: '',
      tempMode: null,
      nonSequentialZones: isPush3 ? (mc === 'PUSH3' ? [2] : [1, 3]) : null
    };

    var revertTimer = null, warnTimer1 = null, warnTimer2 = null, sleepTimer = null;
    var countdownInterval = null;
    var c2Hint = isFut007 || isK2Family;
    var silentCues = Boolean(cfg.silentCues);
    var cue = function (id, o) { if (!silentCues && MiBoxerCueEngine && MiBoxerCueEngine.play) MiBoxerCueEngine.play(id, o); };

    function clearSleep() { if (sleepTimer !== null) { clrT(sleepTimer); sleepTimer = null; } }
    function applySleepDom(sleeping) {
      if (!svgEl || !svgEl.querySelector) return;
      if (sleeping) {
        svgEl.setAttribute('data-k6-screen-sleeping', '1');
        svgEl.setAttribute('data-k6-screen-blank', '1');
      } else {
        svgEl.removeAttribute('data-k6-screen-sleeping');
        svgEl.removeAttribute('data-k6-screen-blank');
      }
      var ledG = svgEl.querySelector('[data-led-screen="1"]');
      if (ledG) ledG.style.opacity = sleeping ? '0' : '1';
      var unitEl = svgEl.querySelector('[data-k6-unit="1"]');
      if (unitEl) unitEl.style.opacity = sleeping ? '0' : '1';
      var modesG = svgEl.querySelector('[data-k6-modes="1"]');
      if (modesG) modesG.style.opacity = sleeping ? '0' : '1';
    }
    function scheduleScreenSleep() {
      if (!isK6OrK5 || (!svgEl && !cfg.enableScreenSleep)) return;
      clearSleep();
      var ms = Number(cfg.screenSleepMs || MIBOXER_ROTARY_PROFILES.screenSleepMs || 3000);
      sleepTimer = setT(function () {
        sleepTimer = null;
        state.screenSleeping = true;
        state.ringMode = 'brightness';
        state.scene = 0;
        state.tempMode = null;
        state.ledText = '';
        applySleepDom(true);
        syncDom();
        onStateChange(snapshot());
      }, ms);
    }
    function wakeScreen() {
      if (!isK6OrK5) return;
      if (state.screenSleeping) {
        state.screenSleeping = false;
        state.ledText = formatKDisplay();
        applySleepDom(false);
      }
      scheduleScreenSleep();
    }

    function clearRevert() {
      if (revertTimer !== null) { clrT(revertTimer); revertTimer = null; }
      if (warnTimer1 !== null) { clrT(warnTimer1); warnTimer1 = null; }
      if (warnTimer2 !== null) { clrT(warnTimer2); warnTimer2 = null; }
    }
    function scheduleRevert(ms, meta) {
      var dur = ms || 3000;
      var wasActive = Boolean(state.tempMode);
      clearRevert();
      var tm = meta || {};
      var lEn = tm.l || tm.label || '🎡 CCT Wheel Mode';
      var lZh = tm.z || tm.labelZh || '🎡 色温滚轮模式';
      state.tempMode = {
        label: lEn, labelZh: lZh,
        revertLabel: tm.revertLabel || '↩ Default Brightness Mode',
        revertLabelZh: tm.revertLabelZh || '↩ 默认亮度模式',
        durationMs: dur, startedAt: Date.now(), expiresAt: Date.now() + dur
      };
      if (!wasActive) cue('temp_mode_arm', { valuePct: 75 });
      if (!cfg.setTimeoutFn && dur >= 1500) {
        warnTimer1 = setT(function () { warnTimer1 = null; if (state.tempMode) cue('temp_mode_tick', { valuePct: 40 }); }, dur - 1000);
        warnTimer2 = setT(function () { warnTimer2 = null; if (state.tempMode) cue('temp_mode_tick', { valuePct: 20 }); }, dur - 500);
      }
      revertTimer = setT(function () {
        revertTimer = null; warnTimer1 = null; warnTimer2 = null;
        if (state.ringMode !== 'brightness' || state.tempMode || state.cctBlink) {
          state.ringMode = 'brightness';
          state.tempMode = null;
          state.cctBlink = false;
          if (isC4) state.ledColor = '#22c55e';
          if (isC3) state.ledColor = '#0ea5e9';
          state.lastHint = '↩ Default Brightness Mode';
          cue('temp_mode_revert');
          syncDom();
          onStateChange(snapshot());
        }
      }, dur);
    }

    function formatKDisplay() {
      if (state.screenSleeping) return '';
      if (state.scene >= 1 && state.scene <= 4) return 'S-' + state.scene;
      if (state.ringMode === 'cct') return String(Math.round((Number(state.kelvin) || 4000) / 100));
      if (state.ringMode === 'hue') return String(Math.round((((Number(state.hue) || 0) % 360) + 360) % 360));
      if (state.ringMode === 'saturation') return Math.round(Math.max(0, Math.min(100, Number(state.saturation)))) + '%';
      if (state.ringMode === 'mode') return state.lastHint && /^S-/.test(state.lastHint) ? state.lastHint : ('P' + String(Math.max(1, Math.min(9, state.dynamicMode || 1))).padStart(2, '0'));
      var briVal = Number.isFinite(Number(state.brightness)) ? Number(state.brightness) : 100;
      return Math.round(Math.max(0, Math.min(100, briVal))) + '%';
    }

    function syncDom() {
      if (!svgEl || !svgEl.querySelector) return;
      if (isC3 || isC4) {
        var led = svgEl.querySelector('[data-vsm-led="1"]');
        if (led && state.ledColor) led.setAttribute('fill', state.ledColor);
      }
      var blinkLed = svgEl.querySelector('[data-cct-blink-led="1"]');
      if (blinkLed) {
        if (blinkLed.getAttribute('data-led-hidden-rest') === '1') {
          if (state.cctBlink) {
            blinkLed.style.transition = 'none';
            blinkLed.setAttribute('fill', '#ff2a2a');
            blinkLed.setAttribute('opacity', '1');
            blinkLed.style.filter = 'drop-shadow(0 0 5px #ff1f1f) drop-shadow(0 0 10px rgba(239,68,68,0.78))';
          } else {
            blinkLed.style.transition = 'opacity 180ms ease-out,filter 180ms ease-out';
            blinkLed.setAttribute('fill', blinkLed.getAttribute('data-led-rest-fill') || '#1f2124');
            blinkLed.setAttribute('opacity', blinkLed.getAttribute('data-led-rest-opacity') || '0.05');
            blinkLed.style.filter = '';
          }
        } else {
          blinkLed.setAttribute('fill', state.cctBlink ? '#f59e0b' : (state.isOn ? '#38bdf8' : '#94a3b8'));
        }
        blinkLed.setAttribute('data-cct-blinking', state.cctBlink ? '1' : '0');
      }
      if (isK5 || isK6) {
        state.ledText = formatKDisplay();
        var scr = svgEl.querySelector('[data-k6-digits="1"]') || svgEl.querySelector('[data-led-screen="1"] text');
        var unitEl = svgEl.querySelector('[data-k6-unit="1"]');
        var uTxtNow = state.screenSleeping ? '' : (state.ringMode === 'cct' ? '×100K' : (state.ringMode === 'hue' ? '°' : (state.ringMode === 'saturation' ? 'SAT' : '')));
        if (scr) {
          scr.textContent = state.ledText;
          scr.setAttribute('fill', '#ff8c1a');
          scr.setAttribute('x', uTxtNow ? '92' : '100');
        }
        if (unitEl) {
          unitEl.textContent = uTxtNow;
          unitEl.setAttribute('fill', '#ff8c1a');
        }
        var activeMk = state.ringMode === 'cct' ? 'CCT' : (state.ringMode === 'hue' ? 'HUE' : (state.ringMode === 'saturation' ? 'SAT' : 'BRI'));
        svgEl.querySelectorAll('[data-k6-mode]').forEach(function (me) {
          me.setAttribute('fill', (!state.screenSleeping && me.getAttribute('data-k6-mode') === activeMk) ? '#ff8c1a' : '#475569');
        });
        applySleepDom(state.screenSleeping);
      }
      var pill = svgEl.parentElement && svgEl.parentElement.querySelector ? svgEl.parentElement.querySelector('[data-vsm-mode-pill="1"]') : null;
      if (pill) {
        var lbl = state.ringMode.toUpperCase();
        if (isC3) lbl = state.ringMode === 'cct' ? 'ORANGE · CCT' : 'BLUE/GREEN · BRI';
        if (isC4) lbl = state.ringMode === 'cct' ? 'ORANGE · CCT' : (state.ringMode === 'hue' ? 'RED · RGB' : 'GREEN · BRI');
        if (isC12 || isK5) lbl = state.panelMode.toUpperCase() + ' · ' + lbl;
        if (isK3Family) lbl = (state.isOn ? 'ON · ' : 'OFF (Wheel Gated) · ') + (isK3S ? 'BRI' : lbl);
        pill.textContent = lbl;
      }
      var tm = svgEl.parentElement && svgEl.parentElement.querySelector ? svgEl.parentElement.querySelector('[data-vsm-timer="1"]') : null;
      if (tm) {
        if (state.countdownSec > 0) {
          tm.style.display = 'inline-flex';
          tm.textContent = '60S OFF: ' + state.countdownSec + 's';
        } else {
          tm.style.display = 'none';
        }
      }
    }

    function snapshot() {
      return Object.assign({}, state);
    }

    function finishEmit(res) {
      if (isK5 || isK6) state.ledText = formatKDisplay();
      syncDom();
      onStateChange(snapshot());
      if (res && res.emitRf) onEmit(res);
      return res;
    }

    function stopCountdown() {
      if (countdownInterval !== null) { clrI(countdownInterval); countdownInterval = null; }
      state.countdownSec = 0;
    }

    function press(padKeyOrAction, value, zoneOverride, pressOpts) {
      var opts2 = pressOpts || {};
      var key = String(padKeyOrAction || '').toLowerCase();
      var isHold = Boolean(opts2.hold || opts2.gesture === 'long');
      var z = (zoneOverride !== undefined && zoneOverride !== null && Number.isFinite(Number(zoneOverride))) ? Number(zoneOverride) : state.activeZone;
      if (isK6OrK5) wakeScreen();
      if (opts2.dialAngleDeg !== undefined && Number.isFinite(Number(opts2.dialAngleDeg))) state.dialAngleDeg = Number(opts2.dialAngleDeg);
      if (isK5 && (key === 'on' || key === 'off' || key === 'turn_on_all' || key === 'turn_off_all' || key === 'master_on' || key === 'master_off')) {
        z = 1; // K5 Master always transmits on group_id = 1
      }

      // (a) Silent local-MCU latches
      if (isB8 || isB3 || isFut100) {
        if (key === 'bank' || key === 'bank_toggle') {
          state.bank = state.bank ? 0 : 1;
          cue('mode_step_cycle', { stepIndex: state.bank + 1, stepCount: 2 });
          return finishEmit({ emitRf: false, silentLatch: true, reason: 'bank_latch', bank: state.bank });
        }
        var zm = key.match(/^zone_(\d+)$/) || key.match(/^z(\d+)$/);
        if (zm || key === 'zone' || key === 'zone_select') {
          var nz = zm ? Number(zm[1]) : Number(value || 0);
          if (nz >= 0) state.activeZone = nz;
          cue('zone_latch_pip', { stepIndex: state.activeZone, stepCount: isB8 ? 8 : 4 });
          return finishEmit({ emitRf: false, silentLatch: true, reason: 'zone_latch', groupId: state.activeZone });
        }
      }
      if (isC12) {
        if (key === 'mode_combo' || key === 'hold_3_4' || (isHold && key === 'combo_3_4')) {
          state.panelMode = state.panelMode === 'zone' ? 'scene' : 'zone';
          cue('mode_step_cycle', { stepIndex: state.panelMode === 'scene' ? 2 : 1, stepCount: 2 });
          return finishEmit({ emitRf: false, silentLatch: true, reason: 'c12_panel_mode', panelMode: state.panelMode });
        }
        if (key === 'wheel_click' || key === 'scroll_wheel_click' || key === 'wheel_mode_btn') {
          state.ringMode = state.ringMode === 'brightness' ? 'cct' : 'brightness';
          cue('mode_step_cycle', { stepIndex: state.ringMode === 'cct' ? 2 : 1, stepCount: 2 });
          return finishEmit({ emitRf: false, silentLatch: true, reason: 'c12_wheel_mode', ringMode: state.ringMode });
        }
      }
      if (isK5) {
        if (key === 'hold_1_4_sce' || key === 'combo_1_4') {
          state.panelMode = 'scene';
          cue('button_hold_latch');
          return finishEmit({ emitRf: false, silentLatch: true, reason: 'k5_sce_mode', panelMode: 'scene' });
        }
        if (key === 'hold_2_3_zon' || key === 'combo_2_3') {
          state.panelMode = 'zone';
          cue('button_hold_latch');
          return finishEmit({ emitRf: false, silentLatch: true, reason: 'k5_zon_mode', panelMode: 'zone' });
        }
        var k5s = key.match(/^(?:scene|zone)_([1-4])$/);
        if (k5s) {
          var sn = Number(k5s[1]);
          state.scene = sn;
          cue(isHold ? 'button_hold_latch' : 'button_tap_on', { stepIndex: sn, stepCount: 4 });
          return finishEmit({
            emitRf: true, action: isHold ? 'scene_' + sn + '_hold' : 'scene_' + sn,
            command: isHold ? 'scene_save' : 'scene_recall',
            button_id: isHold ? 137 : 9, argument: sn - 1, groupId: 1
          });
        }
      }

      // (b) S2-W / S2-B / S2W+ 3-button Touch-Ring mux
      if (isS2) {
        if (key === 'mode_bri' || key === 'bri_key' || key === 'brightness_mode') {
          state.ringMode = 'brightness';
          cue('mode_step_cycle', { stepIndex: 1, stepCount: 4 });
          return finishEmit({ emitRf: false, silentLatch: true, reason: 's2_bri_latch', ringMode: 'brightness' });
        }
        if (key === 'set_white' || key === 'white' || key === 'w') {
          state.ringMode = 'cct';
          cue('mode_step_cycle', { stepIndex: 2, stepCount: 4 });
          return finishEmit({ emitRf: true, action: 'set_white', command: 'set_white', groupId: z, ringMode: 'cct' });
        }
        if (key === 'mode_rgb_sat' || key === 'rgb_sat') {
          state.ringMode = state.ringMode === 'hue' ? 'saturation' : 'hue';
          cue('mode_step_cycle', { stepIndex: state.ringMode === 'hue' ? 3 : 4, stepCount: 4 });
          return finishEmit({ emitRf: false, silentLatch: true, reason: 's2_rgb_sat_toggle', ringMode: state.ringMode });
        }
        if (key === 'touch_ring') {
          var fld = state.ringMode === 'cct' ? 'kelvin' : (state.ringMode === 'hue' ? 'hue' : (state.ringMode === 'saturation' ? 'saturation' : 'brightness'));
          if (value !== undefined) state[fld] = Number(value);
          return finishEmit({ emitRf: true, action: fld, value: Number(value), groupId: z, ringMode: state.ringMode });
        }
      }

      // (b2) S1-W / S1-B / S1W+ Touch-Ring mux with 3000ms auto-revert
      if (isS1) {
        if (key === 'bri_key' || key === 'mode_bri' || key === 'dim') {
          clearRevert();
          state.tempMode = null;
          state.ringMode = 'brightness';
          cue('mode_step_cycle', { stepIndex: 1, stepCount: 2 });
          return finishEmit({ emitRf: false, silentLatch: true, reason: 's1_bri_latch', ringMode: 'brightness' });
        }
        if (key === 'cct_key' || key === 'set_white' || key === 'cct') {
          state.ringMode = 'cct';
          scheduleRevert(3000, { l: '🎡 CCT Ring Mode', z: '🎡 色温触控环模式' });
          return finishEmit({ emitRf: true, action: 'set_white', command: 'set_white', groupId: z, ringMode: 'cct', autoRevertMs: 3000 });
        }
        if (key === 'touch_ring') {
          var s1f = state.ringMode === 'cct' ? 'kelvin' : 'brightness';
          if (value !== undefined) state[s1f] = Number(value);
          if (state.ringMode === 'cct') scheduleRevert(3000, { l: '🎡 CCT Ring Mode', z: '🎡 色温触控环模式' });
          return finishEmit({ emitRf: true, action: s1f, value: Number(value), groupId: z, ringMode: state.ringMode });
        }
      }

      // (c) FUT006 (3s auto-revert) vs FUT007 / K2 / K2S Mired-corrected discrete ring
      if (isFut006 && key === 'wheel_mode_btn') {
        state.ringMode = 'cct';
        scheduleRevert(3000);
        return finishEmit({ emitRf: false, silentLatch: true, reason: 'fut006_cct_latch', ringMode: 'cct', autoRevertMs: 3000 });
      }
      if (isFut006 && (key === 'wheel' || key === 'touch_ring' || key === 'bri_bar' || key === 'brightness' || key === 'kelvin')) {
        var f6f = state.ringMode === 'cct' ? 'kelvin' : 'brightness';
        if (state.ringMode === 'cct') scheduleRevert(3000);
        return finishEmit({ emitRf: true, action: f6f, value: Number(value), groupId: z, ringMode: state.ringMode });
      }
      if (c2Hint) {
        if (key === 'ring_cct_plus' || key === 'cct_cool' || key === 'cct_plus') {
          cue('mode_step_cycle', { stepIndex: 6, stepCount: 8, direction: 'cw' });
          return finishEmit({ emitRf: true, action: 'temperature_down', command: 'temperature_down', miredDir: 'cooler_+K', groupId: z });
        }
        if (key === 'ring_cct_minus' || key === 'cct_warm' || key === 'cct_minus') {
          cue('mode_step_cycle', { stepIndex: 2, stepCount: 8, direction: 'ccw' });
          return finishEmit({ emitRf: true, action: 'temperature_up', command: 'temperature_up', miredDir: 'warmer_-K', groupId: z });
        }
        if (key === 'ring_bri_up' || key === 'bri_up') {
          cue('mode_step_cycle', { stepIndex: 5, stepCount: 8, direction: 'cw' });
          return finishEmit({ emitRf: true, action: 'brightness_up', command: 'brightness_up', groupId: z });
        }
        if (key === 'ring_bri_down' || key === 'bri_down') {
          cue('mode_step_cycle', { stepIndex: 3, stepCount: 8, direction: 'ccw' });
          return finishEmit({ emitRf: true, action: 'brightness_down', command: 'brightness_down', groupId: z });
        }
      }

      // (d) C3 / C3P & C4 live virtual slider LEDs
      if (isC3 || isC3P) {
        if (key === 'on' || key === 'btn_on') {
          if (state.isOn && isC3) {
            state.ringMode = state.ringMode === 'brightness' ? 'cct' : 'brightness';
            state.ledColor = state.ringMode === 'cct' ? '#f97316' : '#0ea5e9';
            cue('mode_step_cycle', { stepIndex: state.ringMode === 'cct' ? 2 : 1, stepCount: 2 });
            return finishEmit({ emitRf: true, action: 'on', state: 'ON', groupId: z, ringMode: state.ringMode, ledColor: state.ledColor });
          }
          state.isOn = true;
          state.ringMode = 'brightness';
          state.ledColor = '#0ea5e9';
          cue('button_tap_on');
          return finishEmit({ emitRf: true, action: 'on', state: 'ON', groupId: z, ringMode: state.ringMode, ledColor: state.ledColor });
        }
        if (key === 'off' || key === 'btn_off') {
          state.isOn = false;
          cue(isHold ? 'button_hold_latch' : 'button_tap_off');
          return finishEmit({ emitRf: true, action: isHold ? 'night_mode' : 'off', state: isHold ? undefined : 'OFF', command: isHold ? 'night_mode' : undefined, groupId: z });
        }
        if (key === 'slot_slider') {
          var c3f = (isC3 && state.ringMode === 'cct') ? 'kelvin' : 'brightness';
          return finishEmit({ emitRf: true, action: c3f, value: Number(value), groupId: z, ringMode: state.ringMode, ledColor: state.ledColor });
        }
      }
      if (isC4) {
        if (key === 'on' || key === 'btn_on') {
          if (state.isOn) {
            if (state.ringMode === 'brightness') { state.ringMode = 'hue'; state.ledColor = '#ef4444'; }
            else if (state.ringMode === 'hue') { state.ringMode = 'cct'; state.ledColor = '#f97316'; }
            else { state.ringMode = 'brightness'; state.ledColor = '#22c55e'; }
            if (state.ringMode !== 'brightness') scheduleRevert(3000, state.ringMode === 'hue' ? { l: '🎨 RGB Slider Mode', z: '🎨 彩光滑条模式' } : { l: '🎡 CCT Slider Mode', z: '🎡 色温滑条模式' });
            else { clearRevert(); state.tempMode = null; }
            cue('mode_step_cycle', { stepIndex: state.ringMode === 'hue' ? 2 : (state.ringMode === 'cct' ? 3 : 1), stepCount: 3 });
          } else {
            state.isOn = true;
            state.ringMode = 'brightness';
            state.ledColor = '#22c55e';
          }
          return finishEmit({ emitRf: true, action: 'on', state: 'ON', groupId: z, ringMode: state.ringMode, ledColor: state.ledColor });
        }
        if (key === 'slot_slider') {
          if (state.ringMode !== 'brightness') scheduleRevert(3000, state.ringMode === 'hue' ? { l: '🎨 RGB Slider Mode', z: '🎨 彩光滑条模式' } : { l: '🎡 CCT Slider Mode', z: '🎡 色温滑条模式' });
          var c4f = state.ringMode === 'hue' ? 'hue' : (state.ringMode === 'cct' ? 'kelvin' : 'brightness');
          return finishEmit({ emitRf: true, action: c4f, value: Number(value), groupId: z, ringMode: state.ringMode, ledColor: state.ledColor });
        }
      }

      // (e) K3 / K3P / K3S ON-gated wheel & no Night Mode
      if (isK3Family) {
        if (key === 'on' || key === 'btn_on' || (key === 'knob_center' && !isHold && !state.isOn)) {
          state.isOn = true;
          return finishEmit({ emitRf: true, action: 'on', state: 'ON', groupId: z });
        }
        if (key === 'off' || key === 'btn_off' || (key === 'knob_center' && !isHold && state.isOn)) {
          if (isHold) {
            state.lastHint = 'No Night Mode on ' + mc;
            return finishEmit({ emitRf: false, silentLatch: true, reason: 'k3_no_night_mode' });
          }
          state.isOn = false;
          return finishEmit({ emitRf: true, action: 'off', state: 'OFF', groupId: z });
        }
        if (isHold && (key === 'knob_center' || key === 'wheel_center' || key === 'btn_power')) {
          if (!isK3S) {
            state.ringMode = state.ringMode === 'brightness' ? 'cct' : 'brightness';
            if (svgEl && state.ringMode === 'cct') scheduleRevert(3000, { l: '🎡 CCT Dial Mode', z: '🎡 色温旋钮模式' });
            else if (state.ringMode === 'brightness') { clearRevert(); state.tempMode = null; }
            return finishEmit({ emitRf: false, silentLatch: true, reason: 'k3_hold_cct_toggle', ringMode: state.ringMode });
          }
          return finishEmit({ emitRf: false, silentLatch: true, reason: 'k3s_no_cct' });
        }
        if (key === 'rotary_step') {
          if (!state.isOn) {
            state.lastHint = 'Toggle ON first (wheel gated while OFF)';
            return finishEmit({ emitRf: false, blocked: true, reason: 'wheel_requires_on' });
          }
          var k3dir = Number(value) < 0 ? -1 : 1;
          var k3IsCct = !isK3S && state.ringMode === 'cct';
          if (k3IsCct) {
            var pk3 = state.kelvin;
            state.kelvin = Math.max(2700, Math.min(6500, state.kelvin + k3dir * 150));
            if (svgEl) scheduleRevert(3000, { l: '🎡 CCT Dial Mode', z: '🎡 色温旋钮模式' });
            cue(k3dir > 0 ? 'dial_push_cw' : 'dial_push_ccw', { valuePct: Math.round((state.kelvin - 2700) / 38) });
            if (state.kelvin === pk3 || state.kelvin === 2700 || state.kelvin === 6500) cue('slider_rail_limit');
            return finishEmit({ emitRf: true, action: 'kelvin', value: Math.round((state.kelvin - 2700) / 38), kelvin: state.kelvin, groupId: z, ringMode: 'cct' });
          }
          var pb3 = state.brightness;
          state.brightness = Math.max(1, Math.min(100, state.brightness + k3dir * 5));
          cue(k3dir > 0 ? 'dial_free_cw' : 'dial_free_ccw', { valuePct: state.brightness });
          if (state.brightness === pb3 || state.brightness === 1 || state.brightness === 100) cue('slider_rail_limit');
          return finishEmit({ emitRf: true, action: 'brightness', value: state.brightness, groupId: z, ringMode: 'brightness' });
        }
        if (key === 'rotary_ring' || key === 'wheel' || key === 'bri_bar' || key === 'cct_bar') {
          if (!state.isOn) {
            state.lastHint = 'Toggle ON first (wheel gated while OFF)';
            return finishEmit({ emitRf: false, blocked: true, reason: 'wheel_requires_on' });
          }
          var k3f = (!isK3S && state.ringMode === 'cct') ? 'kelvin' : 'brightness';
          if (value !== undefined) state[k3f] = Number(value);
          return finishEmit({ emitRf: true, action: k3f, value: Number(value), groupId: z, ringMode: isK3S ? 'brightness' : state.ringMode });
        }
      }

      // (f) K5 / K6 official manual touch icons + outer-ring detent steps + 5s idle sleep
      if (isK6OrK5) {
        if (key === 'bri_mode_rotate') {
          state.ringMode = 'brightness'; state.scene = 0; state.lastHint = '';
          cue('mode_step_cycle', { stepIndex: 1, stepCount: isK6 ? 5 : 2 });
          if (svgEl) mlrsSyncK6DigitalDisplay(svgEl, { mode: 'bri', value: state.brightness, zone: state.activeZone });
          return finishEmit({ emitRf: false, silentLatch: true, reason: 'k6_bri_mode', ringMode: 'brightness', ledText: formatKDisplay() });
        }
        if (key === 'cct_mode_rotate') {
          state.ringMode = 'cct'; state.scene = 0; state.lastHint = '';
          cue('mode_step_cycle', { stepIndex: 2, stepCount: isK6 ? 5 : 2 });
          if (svgEl) mlrsSyncK6DigitalDisplay(svgEl, { mode: 'cct', kelvin: state.kelvin, zone: state.activeZone });
          return finishEmit({ emitRf: false, silentLatch: true, reason: 'k6_cct_mode', ringMode: 'cct', ledText: formatKDisplay() });
        }
        if (isK6 && key === 'rgb_mode_rotate') {
          state.ringMode = 'hue'; state.scene = 0; state.lastHint = '';
          cue('mode_step_cycle', { stepIndex: 3, stepCount: 5 });
          if (svgEl) mlrsSyncK6DigitalDisplay(svgEl, { mode: 'rgb', hue: state.hue, zone: state.activeZone });
          return finishEmit({ emitRf: false, silentLatch: true, reason: 'k6_rgb_mode', ringMode: 'hue', ledText: formatKDisplay() });
        }
        if (isK6 && key === 'sat_mode_rotate') {
          state.ringMode = 'saturation'; state.scene = 0; state.lastHint = '';
          cue('mode_step_cycle', { stepIndex: 4, stepCount: 5 });
          if (svgEl) mlrsSyncK6DigitalDisplay(svgEl, { mode: 'sat', sat: state.saturation, zone: state.activeZone });
          return finishEmit({ emitRf: false, silentLatch: true, reason: 'k6_sat_mode', ringMode: 'saturation', ledText: formatKDisplay() });
        }
        if (isK6 && (key === 'dynamic_mode' || key === 'mode')) {
          if (state.ringMode === 'mode') state.dynamicMode = (state.dynamicMode % 9) + 1;
          state.ringMode = 'mode'; state.scene = 0;
          state.lastHint = 'P' + String(state.dynamicMode).padStart(2, '0');
          cue('mode_step_cycle', { stepIndex: state.dynamicMode, stepCount: 9 });
          if (svgEl) mlrsSyncK6DigitalDisplay(svgEl, { mode: 'dynamic', value: state.dynamicMode, zone: state.activeZone });
          return finishEmit({ emitRf: true, action: 'mode', value: state.dynamicMode, groupId: z, ringMode: 'mode', ledText: state.lastHint });
        }
        if (isK6 && key === 'scene_1') {
          state.scene = 1;
          state.lastHint = isHold ? '💾 Scene Saved' : 'SC1';
          cue(isHold ? 'button_hold_latch' : 'button_tap_on');
          if (svgEl) mlrsSyncK6DigitalDisplay(svgEl, { mode: 'scene', value: 1, zone: state.activeZone });
          return finishEmit({ emitRf: true, action: isHold ? 'scene_1_hold' : 'scene_1', command: isHold ? 'scene_save' : 'scene_recall', button_id: isHold ? 137 : 9, argument: 0, groupId: z, ledText: state.lastHint });
        }
        if (key === 'btn_power') {
          if (isHold && !state.isOn) {
            cue('button_hold_latch');
            state.lastHint = '🌙 Nightlight';
            return finishEmit({ emitRf: true, action: 'night_mode', command: 'night_mode', groupId: z });
          }
          state.isOn = !state.isOn;
          cue(state.isOn ? 'button_tap_on' : 'button_tap_off');
          if (svgEl) mlrsSyncK6DigitalDisplay(svgEl, { on: state.isOn, mode: state.ringMode, value: state.ringMode === 'cct' ? state.kelvin : (state.ringMode === 'hue' ? state.hue : (state.ringMode === 'saturation' ? state.saturation : state.brightness)), zone: state.activeZone });
          return finishEmit({ emitRf: true, action: state.isOn ? 'on' : 'off', state: state.isOn ? 'ON' : 'OFF', groupId: z });
        }
        if (key === 'rotary_step') {
          var kDir = Number(value) < 0 ? -1 : 1;
          state.scene = 0; state.isOn = true;
          if (state.ringMode === 'hue' && isK6) {
            var hStep = Number.isFinite(Number(opts2.stepDeg)) ? Number(opts2.stepDeg) : 15;
            state.hue = (((Number(state.hue) || 0) + kDir * hStep) % 360 + 360) % 360;
            state.lastHint = String(state.hue);
            cue(kDir > 0 ? 'dial_free_cw' : 'dial_free_ccw', { hueDeg: state.hue });
            if (svgEl) mlrsSyncK6DigitalDisplay(svgEl, { mode: 'rgb', hue: state.hue, ringDeg: state.dialAngleDeg, zone: state.activeZone });
            return finishEmit({ emitRf: true, action: 'hue', value: state.hue, color: MIBOXER_ROTARY_PROFILES.k6HueToColor(state.hue), groupId: z, ringMode: 'hue', ledText: String(state.hue) });
          }
          if (state.ringMode === 'cct') {
            var pK = state.kelvin;
            var kMin = Number.isFinite(state.minKelvin) ? state.minKelvin : 1800;
            var kMax = Number.isFinite(state.maxKelvin) ? state.maxKelvin : 10000;
            state.kelvin = Math.max(kMin, Math.min(kMax, (Number(state.kelvin) || 4000) + kDir * 200));
            var kkLbl = String(Math.round(state.kelvin / 100));
            state.lastHint = kkLbl;
            cue(kDir > 0 ? 'dial_free_cw' : 'dial_free_ccw', { valuePct: Math.round(((state.kelvin - kMin) / Math.max(100, kMax - kMin)) * 100) });
            if (state.kelvin === pK || state.kelvin === kMin || state.kelvin === kMax) cue('slider_rail_limit');
            if (svgEl) mlrsSyncK6DigitalDisplay(svgEl, { mode: 'cct', kelvin: state.kelvin, minKelvin: kMin, maxKelvin: kMax, ringDeg: state.dialAngleDeg, zone: state.activeZone });
            return finishEmit({ emitRf: true, action: 'kelvin', value: Math.round(((state.kelvin - kMin) / Math.max(100, kMax - kMin)) * 100), kelvin: state.kelvin, groupId: z, ringMode: 'cct', ledText: kkLbl });
          }
          if (state.ringMode === 'saturation' && isK6) {
            var pS = state.saturation;
            state.saturation = Math.max(0, Math.min(100, (Number.isFinite(Number(state.saturation)) ? Number(state.saturation) : 100) + kDir * 5));
            var satStr = state.saturation + '%';
            state.lastHint = satStr;
            cue(kDir > 0 ? 'dial_free_cw' : 'dial_free_ccw', { valuePct: state.saturation });
            if (state.saturation === pS || state.saturation === 0 || state.saturation === 100) cue('slider_rail_limit');
            if (svgEl) mlrsSyncK6DigitalDisplay(svgEl, { mode: 'sat', sat: state.saturation, ringDeg: state.dialAngleDeg, zone: state.activeZone });
            return finishEmit({ emitRf: true, action: 'saturation', value: state.saturation, groupId: z, ringMode: 'saturation', ledText: satStr });
          }
          if (state.ringMode === 'mode' && isK6) {
            var pSp = state.dynamicSpeed;
            state.dynamicSpeed = Math.max(1, Math.min(9, state.dynamicSpeed + kDir));
            var spStr = 'S-' + state.dynamicSpeed;
            state.lastHint = spStr;
            cue(kDir > 0 ? 'dial_free_cw' : 'dial_free_ccw', { stepIndex: state.dynamicSpeed, stepCount: 9 });
            if (state.dynamicSpeed === pSp || state.dynamicSpeed === 1 || state.dynamicSpeed === 9) cue('slider_rail_limit');
            if (svgEl) mlrsSyncK6DigitalDisplay(svgEl, { mode: 'speed', value: state.dynamicSpeed, ringDeg: state.dialAngleDeg, zone: state.activeZone });
            return finishEmit({ emitRf: true, action: kDir > 0 ? 'mode_speed_up' : 'mode_speed_down', value: state.dynamicSpeed, groupId: z, ringMode: 'mode', ledText: spStr });
          }
          var pB = state.brightness;
          state.brightness = Math.max(0, Math.min(100, (Number.isFinite(Number(state.brightness)) ? Number(state.brightness) : 100) + kDir * 5));
          state.lastHint = state.brightness + '%';
          cue(kDir > 0 ? 'dial_free_cw' : 'dial_free_ccw', { valuePct: state.brightness });
          if (state.brightness === pB || state.brightness === 0 || state.brightness === 100) cue('slider_rail_limit');
          if (svgEl) mlrsSyncK6DigitalDisplay(svgEl, { mode: 'bri', value: state.brightness, ringDeg: state.dialAngleDeg, zone: state.activeZone });
          return finishEmit({ emitRf: true, action: 'brightness', value: state.brightness, groupId: z, ringMode: 'brightness', ledText: state.brightness + '%' });
        }
        if (isK6 && (key === 'rotary_ring' || key === 'wheel')) {
          var k6f = state.ringMode === 'cct' ? 'kelvin' : (state.ringMode === 'hue' ? 'hue' : (state.ringMode === 'saturation' ? 'saturation' : 'brightness'));
          state.scene = 0;
          if (value !== undefined) state[k6f] = Number(value);
          return finishEmit({ emitRf: true, action: k6f, value: Number(value), groupId: z, ledText: formatKDisplay() });
        }
      }

      // (f2) K0S official manual: short press center knob arms 3.0s Temporary CCT Twist Mode
      if (isK0S && (key === 'knob_center' || key === 'rotary_push_1x' || key === 'rotary_hold' || key === 'rotary_step')) {
        if (key === 'rotary_step') {
          var sDir = Number(value) < 0 ? -1 : 1;
          state.isOn = true;
          if (state.ringMode === 'cct') {
            var pk0s = state.kelvin;
            state.kelvin = Math.max(2700, Math.min(6500, state.kelvin + sDir * 150));
            scheduleRevert(3000, { l: '🎡 CCT Dial Mode', z: '🎡 色温旋钮模式', revertLabel: '↩ Default Brightness Mode', revertLabelZh: '↩ 默认亮度模式' });
            cue(sDir > 0 ? 'dial_push_cw' : 'dial_push_ccw', { valuePct: Math.round((state.kelvin - 2700) / 38) });
            if (state.kelvin === pk0s || state.kelvin === 2700 || state.kelvin === 6500) cue('slider_rail_limit');
            return finishEmit({ emitRf: true, action: 'kelvin', value: Math.round((state.kelvin - 2700) / 38), kelvin: state.kelvin, groupId: z, ringMode: 'cct' });
          }
          var pb0s = state.brightness;
          state.brightness = Math.max(1, Math.min(100, state.brightness + sDir * 5));
          cue(sDir > 0 ? 'dial_free_cw' : 'dial_free_ccw', { valuePct: state.brightness });
          if (state.brightness === pb0s || state.brightness === 1 || state.brightness === 100) cue('slider_rail_limit');
          return finishEmit({ emitRf: true, action: 'brightness', value: state.brightness, groupId: z, ringMode: 'brightness' });
        }
        if (isHold || key === 'rotary_hold') {
          cue('button_hold_latch');
          clearRevert(); state.tempMode = null; state.ringMode = 'brightness';
          if (state.isOn) { state.isOn = false; return finishEmit({ emitRf: true, action: 'off', state: 'OFF', groupId: z }); }
          state.lastHint = '🌙 Nightlight';
          return finishEmit({ emitRf: true, action: 'night_mode', command: 'night_mode', groupId: z });
        }
        state.isOn = true;
        state.ringMode = 'cct';
        scheduleRevert(3000, { l: '🎡 CCT Dial Mode', z: '🎡 色温旋钮模式', revertLabel: '↩ Default Brightness Mode', revertLabelZh: '↩ 默认亮度模式' });
        return finishEmit({ emitRf: false, silentLatch: true, reason: 'k0s_cct_3s_arm', ringMode: 'cct', autoRevertMs: 3000 });
      }

      // (f3) K0 / K1 / K2 / FUT087 official manual: short=ON/OFF, hold(ON)=3s CCT twist, hold(OFF)=Nightlight
      if ((isK0 || isK1 || isK2Family || isFut087) && (key === 'knob_center' || key === 'btn_power' || key === 'rotary_push_1x' || key === 'rotary_hold' || key === 'rotary_step')) {
        if (key === 'rotary_step') {
          var rDir = Number(value) < 0 ? -1 : 1;
          state.isOn = true;
          if (!isFut087 && state.ringMode === 'cct') {
            var pkr = state.kelvin;
            state.kelvin = Math.max(2700, Math.min(6500, state.kelvin + rDir * 150));
            state.cctBlink = true;
            scheduleRevert(3000, { l: '🎡 CCT Dial Mode', z: '🎡 色温旋钮模式', revertLabel: '↩ Default Brightness Mode', revertLabelZh: '↩ 默认亮度模式' });
            cue(rDir > 0 ? 'dial_push_cw' : 'dial_push_ccw', { valuePct: Math.round((state.kelvin - 2700) / 38) });
            if (state.kelvin === pkr || state.kelvin === 2700 || state.kelvin === 6500) cue('slider_rail_limit');
            return finishEmit({ emitRf: true, action: 'kelvin', value: Math.round((state.kelvin - 2700) / 38), kelvin: state.kelvin, groupId: z, ringMode: 'cct' });
          }
          var pbr = state.brightness;
          state.brightness = Math.max(1, Math.min(100, state.brightness + rDir * 5));
          cue(rDir > 0 ? 'dial_free_cw' : 'dial_free_ccw', { valuePct: state.brightness });
          if (state.brightness === pbr || state.brightness === 1 || state.brightness === 100) cue('slider_rail_limit');
          return finishEmit({ emitRf: true, action: 'brightness', value: state.brightness, groupId: z, ringMode: 'brightness' });
        }
        if (isHold || key === 'rotary_hold') {
          cue('button_hold_latch');
          if (state.isOn && !isFut087) {
            state.ringMode = 'cct';
            state.cctBlink = true;
            scheduleRevert(3000, { l: '🎡 CCT Dial Mode', z: '🎡 色温旋钮模式', revertLabel: '↩ Default Brightness Mode', revertLabelZh: '↩ 默认亮度模式' });
            return finishEmit({ emitRf: false, silentLatch: true, reason: 'rotary_hold_cct_3s_arm', ringMode: 'cct', autoRevertMs: 3000 });
          }
          state.lastHint = '🌙 Nightlight';
          return finishEmit({ emitRf: true, action: 'night_mode', command: 'night_mode', groupId: z });
        }
        state.isOn = !state.isOn;
        if (!state.isOn) { clearRevert(); state.tempMode = null; state.cctBlink = false; state.ringMode = 'brightness'; }
        cue(state.isOn ? 'button_tap_on' : 'button_tap_off');
        return finishEmit({ emitRf: true, action: state.isOn ? 'on' : 'off', state: state.isOn ? 'ON' : 'OFF', groupId: z });
      }

      // (g) FUT092 / FUT092-B / B4 independent sliders + Hold | -> White (0x11 arg=0..8)
      if (isFut092 || isB4) {
        if (isHold && (key === 'on' || key === 'zone_on' || key === 'master_on')) {
          state.colorOrWhiteMode = 'white';
          cue('button_hold_latch');
          return finishEmit({ emitRf: true, action: 'set_white', command: 'set_white', button_id: 17, argument: z, groupId: z });
        }
        if (isHold && (key === 'off' || key === 'zone_off' || key === 'master_off')) {
          cue('button_hold_latch');
          return finishEmit({ emitRf: true, action: 'night_mode', command: 'night_mode', button_id: 17, argument: 9 + z, groupId: z });
        }
        if (key === 'kelvin' || key === 'cct_bar') {
          return finishEmit({ emitRf: true, action: 'kelvin', value: Number(value), opcode: 0x03, groupId: z });
        }
        if (key === 'saturation' || key === 'sat_bar') {
          return finishEmit({ emitRf: true, action: 'saturation', value: Number(value), opcode: 0x04, groupId: z });
        }
      }

      // (h) U3 no-CCT slider -> S-/S+ adjust CCT in White Mode, Sat after RGB slider
      if (isU3) {
        if (key === 'set_white' || key === 'w') {
          state.colorOrWhiteMode = 'white';
          return finishEmit({ emitRf: true, action: 'set_white', command: 'set_white', groupId: z });
        }
        if (key === 'hue' || key === 'hue_bar' || key === 'rgb_bar') {
          state.colorOrWhiteMode = 'rgb';
          return finishEmit({ emitRf: true, action: 'hue', value: Number(value), groupId: z });
        }
        if (key === 'mode_speed_up' || key === 'mode_speed_down') {
          var dir = key === 'mode_speed_up' ? 1 : -1;
          var tgt = state.colorOrWhiteMode === 'rgb' ? 'saturation_step' : 'kelvin_step';
          return finishEmit({ emitRf: true, action: tgt, command: key, direction: dir, modeContext: state.colorOrWhiteMode, groupId: z });
        }
      }

      // (i) FUT095 / FUT096 / FUT096-B no-CCT, Hold | = White Mode, White + S+/S- = Sat
      if (isFut095_096) {
        if (isHold && (key === 'on' || key === 'zone_on')) {
          state.colorOrWhiteMode = 'white';
          return finishEmit({ emitRf: true, action: 'set_white', command: 'set_white', groupId: z });
        }
        if (key === 'mode_speed_up' || key === 'mode_speed_down') {
          return finishEmit({
            emitRf: true,
            action: state.colorOrWhiteMode === 'white' ? 'saturation_step' : key,
            command: key,
            direction: key === 'mode_speed_up' ? 1 : -1,
            groupId: z
          });
        }
      }

      // (j) U1 / U2 local 60-second countdown timer (0 RF on tap, sends OFF group_id=0 at 0s)
      if (isU1U2 && (key === 'btn_60s' || key === 'timer_60s' || key === '60s')) {
        if (state.countdownSec > 0) {
          stopCountdown();
          return finishEmit({ emitRf: false, silentLatch: true, reason: 'u_timer_cancelled', countdownSec: 0 });
        }
        state.countdownSec = 60;
        countdownInterval = setI(function () {
          state.countdownSec = Math.max(0, state.countdownSec - 1);
          if (state.countdownSec === 0) {
            stopCountdown();
            finishEmit({ emitRf: true, action: 'off', state: 'OFF', groupId: 0, reason: 'u_timer_elapsed' });
          } else {
            syncDom();
            onStateChange(snapshot());
          }
        }, 1000);
        return finishEmit({ emitRf: false, silentLatch: true, reason: 'u_timer_started', countdownSec: 60 });
      }

      // Default pass-through
      if (key === 'on' || key === 'zone_on') state.isOn = true;
      if (key === 'off' || key === 'zone_off') state.isOn = false;
      if (key === 'brightness' && value !== undefined) state.brightness = Number(value);
      if (key === 'kelvin' && value !== undefined) state.kelvin = Number(value);
      if (key === 'hue' && value !== undefined) state.hue = Number(value);
      if (key === 'saturation' && value !== undefined) state.saturation = Number(value);
      if (!opts2.suppressCue) {
        if (isHold) cue('button_hold_latch');
        else if (key === 'off' || key === 'zone_off' || key === 'master_off') cue('button_tap_off');
        else if (key === 'mode_speed_up' || key === 'mode_speed_down' || key === 'mode' || key === 'mode_next' || key === 'mode_prev') cue('mode_step_cycle', { stepIndex: key.includes('up') || key.includes('next') ? 6 : 2, stepCount: 8 });
        else if (/^(on|zone_on|master_on|set_white|white|w|scene)/.test(key)) cue('button_tap_on');
      }
      return finishEmit({ emitRf: true, action: key, value: value, groupId: z, isHold: isHold });
    }

    function applyIncomingState(pkt) {
      if (!pkt || typeof pkt !== 'object') return;
      if (pkt.state === 'ON') state.isOn = true;
      if (pkt.state === 'OFF') state.isOn = false;
      if (pkt.brightness !== undefined) {
        state.brightness = Math.round(Number(pkt.brightness) / (Number(pkt.brightness) > 100 ? 2.55 : 1));
        state.ringMode = 'brightness';
        state.scene = 0;
      }
      if (pkt.color_temp !== undefined) {
        var m = Number(pkt.color_temp);
        state.kelvin = m > 600 ? m : Math.round(1000000 / Math.max(153, m));
        state.ringMode = 'cct';
        state.scene = 0;
      }
      if (pkt.hue !== undefined) { state.hue = Number(pkt.hue); state.ringMode = 'hue'; state.scene = 0; }
      if (pkt.saturation !== undefined) { state.saturation = Number(pkt.saturation); state.ringMode = 'saturation'; state.scene = 0; }
      if (pkt.scene !== undefined) { state.scene = Number(pkt.scene); }
      if (isK5 || isK6) state.ledText = formatKDisplay();
      syncDom();
      onStateChange(snapshot());
    }

    function destroy() {
      clearRevert();
      clearSleep();
      stopCountdown();
    }

    syncDom();
    scheduleScreenSleep();
    return {
      model: mc,
      meta: mObj,
      getState: snapshot,
      press: press,
      applyIncomingState: applyIncomingState,
      setSvgEl: function (el) { svgEl = el; syncDom(); scheduleScreenSleep(); },
      destroy: destroy
    };
  }
  /* === END VIRTUAL_REMOTE_STATE_MACHINE_V1 === */

  function rankSniffCandidates(pkt) {
    var p = pkt || {};
    var proto = String(p.protocol || p.proto || '').toLowerCase();
    var grp = Number.isFinite(Number(p.group_id !== undefined ? p.group_id : p.groupId)) ? Number(p.group_id !== undefined ? p.group_id : p.groupId) : null;
    var btnId = p.button_id !== undefined && Number.isFinite(Number(p.button_id)) ? Number(p.button_id) : null;
    var arg = p.argument !== undefined && Number.isFinite(Number(p.argument)) ? Number(p.argument) : null;
    var cmd = p.command ? String(p.command).toLowerCase() : '';
    var scored = [];
    for (var i = 0; i < MODELS.length; i++) {
      var m = MODELS[i];
      if (!m || m.isCustom) continue;
      var score = 0;
      var reasons = [];
      var mProto = String(m.proto || '').toLowerCase();
      if (proto && mProto === proto) { score += 40; reasons.push('proto=' + proto); }
      else if (proto && Array.isArray(m.altProtos) && m.altProtos.some(function (a) { return String(a || '').toLowerCase() === proto; })) { score += 32; reasons.push('altProto=' + proto); }
      if (grp !== null) {
        if (grp > 4 && Number(m.zones || 1) >= 8) { score += 20; reasons.push('zones>=8'); }
        else if (grp >= 2 && grp <= 4 && Number(m.zones || 1) >= 4) { score += 10; reasons.push('zones>=4'); }
        else if (grp === 1 && Number(m.zones || 1) === 1) { score += 8; reasons.push('1Z'); }
      }
      var prof = getCertifiedProfile(m);
      if (prof) {
        score += 12;
        var hints = prof.wireSignatureHints || {};
        if (proto && String(prof.confirmedProto || '').toLowerCase() === proto) {
          score += 35;
          reasons.push('certified proto=' + proto);
        }
        if (btnId !== null && Array.isArray(hints.buttonIds) && hints.buttonIds.indexOf(btnId) >= 0) {
          score += 120;
          reasons.push('Matched certified ' + prof.model + ' opcode (button_id=' + btnId + (arg !== null ? ', arg=' + arg : '') + ')');
        }
        if (cmd && Array.isArray(hints.commands) && hints.commands.indexOf(cmd) >= 0) {
          score += 45;
          reasons.push('command=' + cmd);
        }
      }
      scored.push({
        id: m.id,
        model: m,
        score: score,
        rfCertified: Boolean(prof),
        reason: reasons.join(' · ') || 'catalog fallback'
      });
    }
    scored.sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      if (a.rfCertified !== b.rfCertified) return a.rfCertified ? -1 : 1;
      return String(a.id).localeCompare(String(b.id));
    });
    return scored;
  }

  function mlrsSmartShortLabel(raw, maxLen, roomPrefix) {
    const max = Math.max(4, Number(maxLen || 12));
    let s = String(raw || '').trim().replace(/\s+/g, ' ');
    if (!s) return '';
    const map = {
      'pergola lights': 'Pergola',
      'patio blind': 'Blind',
      'roller blind': 'Blind',
      'driveway entry gate': 'Entry Gate',
      'courtyard fountain': 'Fountain',
      'knob cap decal': 'Center Dial',
      'lounge downlights': 'Lights',
      'bedroom ceiling fan': 'Fan',
      'bedroom split ac': 'AC',
      'left bedroom blind': 'Left Blind',
      'right bedroom blind': 'Right Blind'
    };
    const low = s.toLowerCase();
    if (map[low]) return map[low];
    const prefixes = [];
    if (roomPrefix) prefixes.push(String(roomPrefix).trim());
    prefixes.push('Patio', 'Lounge', 'Living', 'Master', 'Bedroom', 'Kitchen', 'Study', 'Exterior', 'Courtyard', 'Driveway');
    for (let i = 0; i < prefixes.length; i++) {
      const p = prefixes[i];
      if (!p) continue;
      const re = new RegExp('^' + p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s+', 'i');
      if (re.test(s)) {
        const stripped = s.replace(re, '').trim();
        if (stripped) { s = stripped; break; }
      }
    }
    s = s.replace(/\s+(Lights|Light|Downlights)$/i, (m, w) => s.split(' ').length > 1 ? '' : m).trim() || s;
    if (s.length <= max) return s;
    const words = s.split(' ').filter(Boolean);
    if (words.length <= 1) return s; // Never slice a single word mid-word!
    let acc = words[0];
    for (let wi = 1; wi < words.length; wi++) {
      const cand = acc + ' ' + words[wi];
      if (cand.length <= max) acc = cand;
      else break;
    }
    return acc;
  }

  function mlrsSyncK6DigitalDisplay(svgEl, patch) {
    if (!svgEl || !patch) return null;
    const scr = svgEl.querySelector('[data-k6-digital-screen="1"]');
    const ledG = svgEl.querySelector('[data-led-screen="1"]');
    const ledTxt = svgEl.querySelector('[data-k6-digits="1"]') || svgEl.querySelector('[data-led-screen="1"] text');
    const unitEl = svgEl.querySelector('[data-k6-unit="1"]');
    if (!ledTxt) return null;
    const modeRaw = String(patch.mode || (patch.on === false ? 'off' : 'bri')).toLowerCase();
    const isOff = patch.on === false || modeRaw === 'off';
    const valNum = Number(patch.value ?? patch.bri ?? 100);
    let txt = '100%';
    let unitTxt = '';
    let haloCol = '#ff8c1a';
    let activeMode = 'BRI';
    if (isOff) {
      txt = 'OFF';
      haloCol = '#475569';
      activeMode = 'BRI';
    } else if (modeRaw === 'cct' || modeRaw === 'kelvin') {
      const kMin = Number(patch.minKelvin || 1800);
      const kMax = Number(patch.maxKelvin || 10000);
      const k = Number(patch.kelvin ?? (valNum > 200 ? valNum : (2600 + (Math.max(0, Math.min(100, valNum)) / 100) * 3400)));
      const kk = Math.max(Math.round(kMin / 100), Math.min(Math.round(kMax / 100), Math.round(k / 100)));
      txt = `${kk}`;
      unitTxt = '×100K';
      haloCol = '#ff8c1a';
      activeMode = 'CCT';
    } else if (modeRaw === 'rgb' || modeRaw === 'hue') {
      const h = Math.round(((Number(patch.hue ?? valNum ?? 0) % 360) + 360) % 360);
      txt = `${h}`;
      unitTxt = '°';
      haloCol = MIBOXER_ROTARY_PROFILES.k6HueToColor(h);
      activeMode = 'HUE';
    } else if (modeRaw === 'sat' || modeRaw === 'saturation') {
      const s = Math.max(0, Math.min(100, Math.round(Number(patch.sat ?? valNum ?? 100))));
      txt = `${s}%`;
      unitTxt = 'SAT';
      haloCol = '#ff8c1a';
      activeMode = 'SAT';
    } else if (modeRaw === 'dynamic' || modeRaw === 'mode') {
      const mN = Math.max(1, Math.min(9, Math.round(Number(valNum || 1))));
      txt = `P${String(mN).padStart(2, '0')}`;
      haloCol = '#ff8c1a';
      activeMode = 'HUE';
    } else if (modeRaw === 'speed') {
      const spN = Math.max(1, Math.min(9, Math.round(Number(valNum || 1))));
      txt = `S-${spN}`;
      haloCol = '#ff8c1a';
      activeMode = 'HUE';
    } else if (modeRaw === 'blind' || modeRaw === 'cover') {
      const p = Math.max(0, Math.min(100, Math.round(valNum)));
      txt = p >= 100 ? '100%' : `${p}%`;
      unitTxt = 'BLD';
      haloCol = '#ff8c1a';
      activeMode = 'BRI';
    } else if (modeRaw === 'ac' || modeRaw === 'climate') {
      const tc = Math.max(16, Math.min(30, Number(valNum || 22)));
      txt = `${tc.toFixed(1).replace(/\.0$/, '')}°`;
      haloCol = '#ff8c1a';
      activeMode = 'CCT';
    } else if (modeRaw === 'fan') {
      const sp = Math.max(1, Math.min(4, Math.round(valNum > 4 ? Math.ceil(valNum / 25) : valNum)));
      txt = `SP${sp}`;
      haloCol = '#ff8c1a';
      activeMode = 'BRI';
    } else if (modeRaw === 'scene') {
      const scN = Math.max(1, Math.min(4, Math.round(valNum || 1)));
      txt = `S-${scN}`;
      haloCol = '#ff8c1a';
      activeMode = 'BRI';
    } else {
      const p = Math.max(0, Math.min(100, Math.round(Number.isFinite(valNum) ? valNum : 100)));
      txt = `${p}%`;
      haloCol = '#ff8c1a';
      activeMode = 'BRI';
    }
    const isSleep = Boolean(patch.sleep);
    ledTxt.textContent = isSleep ? '' : txt;
    ledTxt.setAttribute('fill', '#ff8c1a');
    ledTxt.setAttribute('x', (!isSleep && unitTxt) ? '92' : '100');
    if (unitEl) {
      unitEl.textContent = isSleep ? '' : unitTxt;
      unitEl.setAttribute('fill', '#ff8c1a');
      unitEl.style.opacity = isSleep ? '0' : '1';
    }
    const halo = svgEl.querySelector('[data-k6-halo="1"]');
    if (halo) halo.setAttribute('stroke', isOff ? '#334155' : haloCol);
    if (scr) {
      scr.querySelectorAll('[data-k6-mode]').forEach(el => {
        el.setAttribute('fill', (!isSleep && el.getAttribute('data-k6-mode') === activeMode) ? (isOff ? '#64748b' : '#ff8c1a') : '#475569');
      });
      if (patch.zone !== undefined && patch.zone !== null) {
        const zN = Math.max(1, Math.min(4, Number(patch.zone) || 1));
        scr.querySelectorAll('[data-k6-z]').forEach(el => {
          el.setAttribute('fill', Number(el.getAttribute('data-k6-z')) === zN ? '#ff8c1a' : '#475569');
        });
      }
    }
    if (patch.sleep !== undefined && scr) {
      if (patch.sleep) {
        svgEl.setAttribute('data-k6-screen-sleeping', '1');
        svgEl.setAttribute('data-k6-screen-blank', '1');
      } else {
        svgEl.removeAttribute('data-k6-screen-sleeping');
        svgEl.removeAttribute('data-k6-screen-blank');
      }
      if (ledG) ledG.style.opacity = patch.sleep ? '0' : '1';
      const modesG = scr.querySelector('[data-k6-modes="1"]');
      if (modesG) modesG.style.opacity = patch.sleep ? '0' : '1';
    }
    if (patch.ringDeg !== undefined && patch.ringDeg !== null) {
      const ringEl = svgEl.querySelector('[data-rotary-ring="1"], [data-rotary-ring="outer"], [data-k6-outer-ring="1"]');
      if (ringEl) ringEl.style.transform = `rotate(${Math.round(Number(patch.ringDeg))}deg)`;
      const faceEl = svgEl.querySelector('[data-rotary-face="stationary"]');
      if (faceEl) faceEl.style.transform = 'rotate(0deg)';
    }
    return { text: txt, unit: unitTxt, mode: activeMode, haloColor: haloCol };
  }

  // === Wave 37: Shared Two-State Smart Scene Toggle & Snapshot/Restore Engine ===
  function normalizeSceneActionMode(raw) {
    const s = String(raw || '').trim().toLowerCase();
    if (s === 'activate_scene') return 'activate_scene';
    if (s === 'deactivate_scene') return 'deactivate_scene';
    return 'toggle_scene';
  }
  function normalizeSceneOffMode(raw) {
    const s = String(raw || '').trim();
    const lo = s.toLowerCase();
    if (lo === 'restore' || lo === 'restore_prev') return 'restore_prev';
    if (lo === 'exit_open' || lo === 'exit_scene') return 'exit_scene';
    if (lo === 'quiet_off') return 'quiet_off';
    if (/^scene:[A-Za-z0-9_-]+$/.test(s)) return s;
    return 'quiet_off';
  }
  function formatSceneOffLabel(offMode, allScenes, zh, short) {
    const m = normalizeSceneOffMode(offMode);
    if (m === 'restore_prev') return zh ? (short ? '↩️ 恢复原状' : '↩️ 恢复场景前状态') : (short ? '↩️ Restore Previous' : '↩️ Restore Previous Room State');
    if (m === 'exit_scene') return zh ? (short ? '☀️ 退出/开窗' : '☀️ 退出场景 / 打开窗帘') : (short ? '☀️ Exit / Open Up' : '☀️ Exit / Open Up Scene');
    if (m.startsWith('scene:')) {
      const cid = m.slice(6);
      const list = Array.isArray(allScenes) ? allScenes : [];
      const cs = list.find(x => x && x.id === cid);
      const cn = (cs && cs.name) || cid;
      return `🎬 ${short ? cn.slice(0, 14) : ((zh ? '切换场景: ' : 'Scene: ') + cn)}`;
    }
    return zh ? (short ? '🌙 静音全关' : '🌙 静音关闭 (保持窗帘关闭)') : (short ? '🌙 Quiet Off' : '🌙 Quiet Off (Keep Blinds Closed)');
  }
  function buildSceneInactiveActions(scene, offMode, priorSnap, allScenes) {
    const mode = normalizeSceneOffMode(offMode || (scene && scene.inactiveMode));
    const acts = (scene && Array.isArray(scene.actions)) ? scene.actions : [];
    if (mode.startsWith('scene:')) {
      const cid = mode.slice(6);
      const cs = (Array.isArray(allScenes) ? allScenes : []).find(x => x && x.id === cid);
      if (cs && Array.isArray(cs.actions)) return cs.actions.map(a => Object.assign({}, a));
    }
    if (mode === 'restore_prev' && Array.isArray(priorSnap) && priorSnap.length) {
      return priorSnap.map(p => Object.assign({}, p));
    }
    if (mode === 'exit_scene') {
      return acts.map(a => {
        const k = String((a && a.kind) || 'light').toLowerCase();
        if (k === 'cover' || k === 'blind' || k === 'shade') return Object.assign({}, a, { on: true, position: 100, tilt: 'up' });
        if (k === 'gate' || k === 'lock') return Object.assign({}, a, { on: false, locked: true, position: 0 });
        if (k === 'climate') return Object.assign({}, a, { on: false, active: false, mode: 'off' });
        if (k === 'fan') return Object.assign({}, a, { on: false, active: false, speed: 0 });
        if (k === 'water') return Object.assign({}, a, { on: false, active: false });
        if (k === 'light') return Object.assign({}, a, { on: true, bri: 75, lightMode: 'cct', colorTemp: 5500, colorPreset: 'daylight' });
        return Object.assign({}, a, { on: false, active: false });
      });
    }
    return acts.map(a => {
      const k = String((a && a.kind) || 'light').toLowerCase();
      if (k === 'cover' || k === 'blind' || k === 'shade') return Object.assign({}, a, { on: false, position: 0, tilt: 'closed' });
      if (k === 'gate' || k === 'lock') return Object.assign({}, a, { on: false, locked: true, position: 0 });
      if (k === 'fan') return Object.assign({}, a, { on: false, active: false, speed: 0 });
      if (k === 'climate') return Object.assign({}, a, { on: false, active: false, mode: 'off' });
      if (k === 'light') return Object.assign({}, a, { on: false, bri: 0, colorPreset: 'off' });
      return Object.assign({}, a, { on: false, active: false });
    });
  }
  function createSmartSceneToggleEngine(engOpts) {
    const eo = engOpts || {};
    const activeMap = Object.create(null);
    const snapshots = Object.create(null);
    const deviceStates = Object.create(null);
    let scenePool = Array.isArray(eo.scenes) ? eo.scenes.slice() : [];
    const _dk = (a) => String((a && (a.id || a.targetHint || a.entityId)) || '');
    const _getDev = (id, hint) => (id && deviceStates[id]) || (hint && deviceStates[hint]) || null;
    const _setDev = (id, patch, hint) => {
      if (!patch || typeof patch !== 'object') return null;
      const cur = _getDev(id, hint) || {};
      const next = Object.assign({}, cur, patch);
      if (id) deviceStates[id] = next;
      if (hint && hint !== id) deviceStates[hint] = next;
      return next;
    };
    const _seed = (mapOrArr) => {
      if (!mapOrArr || typeof mapOrArr !== 'object') return;
      if (Array.isArray(mapOrArr)) {
        mapOrArr.forEach(d => { if (d && d.id) _setDev(d.id, d, d.targetHint); });
      } else {
        Object.keys(mapOrArr).forEach(k => _setDev(k, mapOrArr[k]));
      }
    };
    if (eo.deviceStates) _seed(eo.deviceStates);
    const _snapAction = (a, callOpts) => {
      const id = _dk(a);
      const ext = (callOpts && typeof callOpts.getDeviceState === 'function' ? callOpts.getDeviceState(a) : null)
        || (typeof eo.getDeviceState === 'function' ? eo.getDeviceState(a) : null);
      if (ext && typeof ext === 'object') return Object.assign({}, a, ext);
      const hs = callOpts && callOpts.hass && callOpts.hass.states && a.entityId ? callOpts.hass.states[a.entityId] : null;
      if (hs && hs.attributes) {
        return Object.assign({}, a, {
          on: hs.state !== 'off' && hs.state !== 'closed' && hs.state !== 'locked',
          position: hs.attributes.current_position !== undefined ? Number(hs.attributes.current_position) : (hs.state === 'open' ? 100 : 0),
          bri: hs.attributes.brightness !== undefined ? Math.round((Number(hs.attributes.brightness) / 255) * 100) : (hs.state === 'off' ? 0 : 60),
          colorTemp: hs.attributes.color_temp_kelvin !== undefined ? Number(hs.attributes.color_temp_kelvin) : a.colorTemp,
          speed: hs.attributes.percentage !== undefined ? Number(hs.attributes.percentage) : a.speed
        });
      }
      const loc = _getDev(a.id, a.targetHint) || (a.entityId && _getDev(a.entityId));
      if (loc) return Object.assign({}, a, loc);
      const k = String(a.kind || 'light').toLowerCase();
      return Object.assign({}, a, { on: k === 'cover', position: k === 'cover' ? 100 : 0, bri: k === 'light' ? 60 : 0, speed: 0, locked: k === 'gate' || k === 'lock', _fallback: true, id });
    };
    const _applyToStore = (acts) => {
      (acts || []).forEach(a => {
        const k = String(a.kind || 'light').toLowerCase();
        const patch = { on: a.on !== false, active: a.on !== false };
        if (a.bri !== undefined) patch.bri = Number(a.bri);
        if (a.position !== undefined) patch.position = Number(a.position);
        if (a.tilt !== undefined) patch.tilt = a.tilt;
        if (a.lightMode !== undefined) patch.lightMode = a.lightMode;
        if (a.hue !== undefined) patch.hue = a.hue;
        if (a.sat !== undefined) patch.sat = a.sat;
        if (a.colorTemp !== undefined) patch.colorTemp = a.colorTemp;
        if (a.speed !== undefined) patch.speed = Number(a.speed);
        if (a.mode !== undefined) patch.mode = a.mode;
        if (a.temp !== undefined) patch.temp = Number(a.temp);
        if (a.locked !== undefined || k === 'gate' || k === 'lock') patch.locked = Boolean(a.locked);
        _setDev(a.id || a.entityId, patch, a.targetHint);
      });
    };
    const trigger = (bindOrScene, callOpts) => {
      const co = callOpts || {};
      const list = Array.isArray(co.sceneList) ? co.sceneList : scenePool;
      if (Array.isArray(co.sceneList) && co.sceneList.length) scenePool = co.sceneList.slice();
      const sb = (bindOrScene && bindOrScene.smartBind) || {};
      const tp = String((bindOrScene && bindOrScene.targetPreset) || '');
      const sid = String(sb.sceneId || (bindOrScene && bindOrScene.sceneId) || (tp.startsWith('scene:') ? tp.slice(6) : (tp.startsWith('scene_id:') ? tp.slice(9) : '')) || (bindOrScene && bindOrScene.id) || '');
      const found = list.find(x => x && x.id === sid) || null;
      const baseSc = (bindOrScene && Array.isArray(bindOrScene.actions)) ? bindOrScene : null;
      const isInlineDraft = Boolean(baseSc && !bindOrScene.smartBind && !bindOrScene.targetPreset);
      const scene = isInlineDraft ? baseSc : (found || baseSc || { id: sid, name: sb.deviceName || (bindOrScene && (bindOrScene.name || bindOrScene.label)) || sid || 'Scene', emoji: sb.emoji || '🎬', world: sb.world || '3d', inactiveMode: sb.offMode || sb.inactiveMode || 'quiet_off', actions: Array.isArray(sb.actions) ? sb.actions : [] });
      const effId = scene.id || sid;
      const actMode = normalizeSceneActionMode(co.actionMode || (bindOrScene && (bindOrScene.actionMode || bindOrScene.aspect)) || sb.actionMode || 'toggle_scene');
      const offMode = normalizeSceneOffMode(co.offMode || (bindOrScene && bindOrScene.offMode) || sb.offMode || scene.inactiveMode || 'quiet_off');
      const isCurOn = Boolean(activeMap[effId]);
      const nextPhase = co.forcePhase === 'active' || co.forcePhase === 'inactive'
        ? co.forcePhase
        : (actMode === 'activate_scene' ? 'active' : (actMode === 'deactivate_scene' ? 'inactive' : (isCurOn ? 'inactive' : 'active')));
      const zh = Boolean(co.isZh);
      const pref = co.prefix ? String(co.prefix) : '';
      const shortOff = formatSceneOffLabel(offMode, list, zh, true);
      const cueEng = (typeof MiBoxerCueEngine !== 'undefined') ? MiBoxerCueEngine : null;
      let res;
      if (nextPhase === 'active') {
        const snap = (Array.isArray(co.priorSnapshot) && co.priorSnapshot.length)
          ? co.priorSnapshot.map(a => Object.assign({}, a))
          : (scene.actions || []).map(a => _snapAction(a, co));
        snapshots[effId] = snap;
        const runActs = (scene.actions || []).map(a => Object.assign({}, a));
        _applyToStore(runActs);
        activeMap[effId] = true;
        if (cueEng && co.skipCue !== true) { try { cueEng.play('button_tap_on', { userGesture: co.userGesture !== false }); } catch (_) {} }
        const hint = actMode === 'activate_scene' ? (zh ? '单向激活' : '1-Way') : (zh ? `再按 → ${shortOff}` : `2nd tap → ${shortOff}`);
        res = { ok: true, sceneId: effId, scene, phase: 'active', active: true, actionMode: actMode, offMode, actions: runActs, snapshot: snap, count: runActs.length, cuePlayed: Boolean(cueEng && co.skipCue !== true), hudText: `🎬 ${pref}${scene.name} · ON (${hint})` };
      } else if (offMode.startsWith('scene:')) {
        const cid = offMode.slice(6);
        const cs = list.find(x => x && x.id === cid);
        activeMap[effId] = false;
        if (cs) {
          snapshots[cid] = (cs.actions || []).map(a => _snapAction(a, co));
          const cActs = (cs.actions || []).map(a => Object.assign({}, a));
          _applyToStore(cActs);
          activeMap[cid] = true;
          if (cueEng && co.skipCue !== true) { try { cueEng.play('button_tap_on', { userGesture: co.userGesture !== false }); } catch (_) {} }
          res = { ok: true, sceneId: effId, counterSceneId: cid, scene, phase: 'counter_scene', active: false, actionMode: actMode, offMode, actions: cActs, count: cActs.length, cuePlayed: Boolean(cueEng && co.skipCue !== true), hudText: `🎬 ${pref}${scene.name} → ${cs.name} · ON` };
        } else {
          const runActs = buildSceneInactiveActions(scene, 'quiet_off', snapshots[effId], list);
          _applyToStore(runActs);
          if (cueEng && co.skipCue !== true) { try { cueEng.play('button_tap_off', { userGesture: co.userGesture !== false }); } catch (_) {} }
          res = { ok: true, sceneId: effId, scene, phase: 'inactive', active: false, actionMode: actMode, offMode: 'quiet_off', actions: runActs, count: runActs.length, cuePlayed: Boolean(cueEng && co.skipCue !== true), hudText: `🌙 ${pref}${scene.name} · OFF (${zh ? '静音全关' : 'Quiet Off Applied'})` };
        }
      } else {
        const effSnap = (snapshots[effId] && snapshots[effId].length)
          ? snapshots[effId]
          : (Array.isArray(co.priorSnapshot) && co.priorSnapshot.length ? co.priorSnapshot.map(a => Object.assign({}, a)) : snapshots[effId]);
        const runActs = buildSceneInactiveActions(scene, offMode, effSnap, list);
        _applyToStore(runActs);
        activeMap[effId] = false;
        if (cueEng && co.skipCue !== true) { try { cueEng.play('button_tap_off', { userGesture: co.userGesture !== false }); } catch (_) {} }
        const offMsg = offMode === 'restore_prev'
          ? `↩️ ${pref}${scene.name} · OFF (${zh ? '已恢复场景前状态' : 'Restored Previous State'})`
          : (offMode === 'exit_scene'
            ? `☀️ ${pref}${scene.name} · OFF (${zh ? '已执行退出/开窗' : 'Exit Scene Applied'})`
            : `🌙 ${pref}${scene.name} · OFF (${zh ? '静音全关已执行' : 'Quiet Off Applied'})`);
        res = { ok: true, sceneId: effId, scene, phase: 'inactive', active: false, actionMode: actMode, offMode, actions: runActs, count: runActs.length, cuePlayed: Boolean(cueEng && co.skipCue !== true), hudText: offMsg };
      }
      if (typeof co.onDispatch === 'function') { try { co.onDispatch(res); } catch (_) {} }
      else if (typeof eo.onDispatch === 'function') { try { eo.onDispatch(res); } catch (_) {} }
      return res;
    };
    return {
      trigger,
      isActive: (sid) => Boolean(activeMap[String(sid || '')]),
      setActive: (sid, flag) => { if (sid) activeMap[String(sid)] = Boolean(flag); },
      getSnapshot: (sid) => snapshots[String(sid || '')] || null,
      getDeviceState: _getDev,
      setDeviceState: _setDev,
      seedDeviceStates: _seed,
      setScenes: (arr) => { if (Array.isArray(arr)) scenePool = arr.slice(); },
      getScenes: () => scenePool.slice(),
      getStateSummary: () => ({ active: Object.assign({}, activeMap), snapshotKeys: Object.keys(snapshots) })
    };
  }

  // ================= Wave 43.1: Universal Multi-Zone Shared-Surface Resolver & acceptGroups Compiler =================
  const MZ_SLOT_ALIASES = {
    bri_bar: ['bri_bar', 'brightness', 'right_bar', 'bri', 'level'],
    brightness: ['bri_bar', 'brightness', 'right_bar', 'bri', 'level'],
    bri: ['bri_bar', 'brightness', 'right_bar', 'bri', 'level'],
    level: ['bri_bar', 'brightness', 'right_bar', 'bri', 'level'],
    right_bar: ['right_bar', 'bri_bar', 'brightness'],
    cct_bar: ['cct_bar', 'kelvin', 'left_bar', 'color_temp', 'cct'],
    kelvin: ['cct_bar', 'kelvin', 'left_bar', 'color_temp', 'cct'],
    color_temp: ['cct_bar', 'kelvin', 'left_bar', 'color_temp', 'cct'],
    cct: ['cct_bar', 'kelvin', 'left_bar', 'color_temp', 'cct'],
    sat_bar: ['sat_bar', 'saturation', 'left_bar', 'sat'],
    saturation: ['sat_bar', 'saturation', 'left_bar', 'sat'],
    sat: ['sat_bar', 'saturation', 'left_bar', 'sat'],
    left_bar: ['left_bar', 'cct_bar', 'kelvin', 'sat_bar', 'saturation'],
    hue_ring: ['hue_ring', 'color_wheel', 'hue'],
    color_wheel: ['hue_ring', 'color_wheel', 'hue'],
    hue: ['hue_ring', 'color_wheel', 'hue'],
    mode_pad: ['mode_pad', 'btn_m', 'mode'],
    btn_m: ['mode_pad', 'btn_m', 'mode'],
    mode: ['mode_pad', 'btn_m', 'mode'],
    white_pad: ['white_pad', 'btn_w', 'set_white', 'center_w', 'white'],
    btn_w: ['white_pad', 'btn_w', 'set_white', 'center_w', 'white'],
    set_white: ['white_pad', 'btn_w', 'set_white', 'center_w', 'white'],
    center_w: ['white_pad', 'btn_w', 'set_white', 'center_w', 'white'],
    white: ['white_pad', 'btn_w', 'set_white', 'center_w', 'white'],
    speed_up: ['speed_up', 'btn_sup', 'mode_speed_up'],
    btn_sup: ['speed_up', 'btn_sup', 'mode_speed_up'],
    mode_speed_up: ['speed_up', 'btn_sup', 'mode_speed_up'],
    speed_dn: ['speed_dn', 'btn_sdn', 'mode_speed_down'],
    btn_sdn: ['speed_dn', 'btn_sdn', 'mode_speed_down'],
    mode_speed_down: ['speed_dn', 'btn_sdn', 'mode_speed_down']
  };

  function _mzIsNonEmptyPad(p) {
    return Boolean(
      p && typeof p === 'object' && (
        (p.targetPreset && String(p.targetPreset).trim()) ||
        (p.label && String(p.label).trim()) ||
        p.smartBind ||
        (p.aspect && String(p.aspect).trim())
      )
    );
  }

  function _mzIsZonePadKey(k) {
    return /^(zone_\d+(?:_(?:on|off))?|z\d+_(?:on|off)|scene_\d+|btn_all(?:_(?:on|off))?|master_(?:on|off))$/i.test(String(k || ''));
  }

  function normalizeSharedSurfaceSlotKey(slotKey) {
    const raw = String(slotKey || '').trim().replace(/^z[1-8]_/i, '');
    if (!raw) return '';
    const lc = raw.toLowerCase();
    if (/^(hue|bri|cct|sat)_seg_\d+$/i.test(lc)) return lc;
    if (/^(left_bar|right_bar)(?:_\d+)?$/i.test(lc)) return lc;
    if (/^rotary_(turn_free|turn_pushed|push_1x|push_2x|hold)$/i.test(lc)) return lc;
    if (lc === 'brightness' || lc === 'bri' || lc === 'level' || lc === 'bri_bar') return 'bri_bar';
    if (lc === 'kelvin' || lc === 'color_temp' || lc === 'cct' || lc === 'cct_bar') return 'cct_bar';
    if (lc === 'saturation' || lc === 'sat' || lc === 'sat_bar') return 'sat_bar';
    if (lc === 'hue' || lc === 'color_wheel' || lc === 'hue_ring') return 'hue_ring';
    if (lc === 'mode' || lc === 'btn_m' || lc === 'mode_pad') return 'mode_pad';
    if (lc === 'set_white' || lc === 'white' || lc === 'btn_w' || lc === 'white_pad' || lc === 'center_w') return 'white_pad';
    if (lc === 'mode_speed_up' || lc === 'speed_up' || lc === 'btn_sup') return 'speed_up';
    if (lc === 'mode_speed_down' || lc === 'speed_dn' || lc === 'btn_sdn') return 'speed_dn';
    return lc;
  }

  function resolveMultiZoneModelMeta(remoteModelOrDef) {
    let mod = null;
    let rem = {};
    if (typeof remoteModelOrDef === 'string') {
      const targetId = remoteModelOrDef.trim().toUpperCase();
      mod = MODELS.find(m => m && String(m.id || '').toUpperCase() === targetId) ||
            MODELS.find(m => m && String(m.base || '').toUpperCase() === targetId) ||
            { id: targetId, zones: /^FUT089$|^FUT089-B$|^B8$|^B8-B$|^C8$/i.test(targetId) ? 8 : 4 };
    } else if (remoteModelOrDef && typeof remoteModelOrDef === 'object') {
      rem = remoteModelOrDef;
      if (remoteModelOrDef.mod && typeof remoteModelOrDef.mod === 'object') mod = remoteModelOrDef.mod;
      else if (remoteModelOrDef.baseModelId || remoteModelOrDef.model) {
        const tid = String(remoteModelOrDef.baseModelId || remoteModelOrDef.model || '').toUpperCase();
        mod = MODELS.find(m => m && String(m.id || '').toUpperCase() === tid) ||
              MODELS.find(m => m && String(m.base || '').toUpperCase() === tid) ||
              remoteModelOrDef;
      } else {
        mod = remoteModelOrDef;
      }
    } else {
      mod = { id: 'UNKNOWN', zones: 1 };
    }
    const rawZones = Number((mod && mod.zones) || rem.num_zones || rem.zones || 1);
    const maxZones = Math.max(1, Math.min(8, Number.isFinite(rawZones) ? rawZones : 1));
    const modelId = String((mod && (mod.base || mod.id)) || rem.baseModelId || rem.model || '').toUpperCase();
    return { model: mod, modelId, maxZones, isMultiZone: maxZones >= 2 };
  }

  function getMultiZoneZoneKind(pads, z) {
    if (!pads || typeof pads !== 'object') return 'unassigned';
    const zn = Math.max(1, Math.min(8, Number(z) || 1));
    const p = pads['zone_' + zn] || pads['zone_' + zn + '_on'] || pads['z' + zn + '_on'] || pads['zone_' + zn + '_off'];
    if (!_mzIsNonEmptyPad(p)) return 'unassigned';
    const tp = String(p.targetPreset || '').toLowerCase();
    const sb = (p.smartBind && typeof p.smartBind === 'object') ? p.smartBind : null;
    const sbKind = String((sb && sb.kind) || '').toLowerCase();
    const asp = String(p.aspect || (sb && sb.aspect) || '').toLowerCase();
    if (tp.startsWith('scene:') || tp.startsWith('scene_id:') || sbKind === 'scene' || /^(scene|toggle_scene|activate_scene|deactivate_scene)$/.test(asp)) {
      return 'scene';
    }
    if (sbKind === 'light' || sbKind === 'group' || sbKind === 'zone' || /^light\./.test(String((sb && (sb.entityId || sb.id)) || ''))) {
      return 'light_zone';
    }
    if (tp.startsWith('zone:') || /^group:/i.test(tp)) {
      return 'light_zone';
    }
    if (sbKind === 'knob_shift' || tp === '__shift_3s__' || /^(switch|fan|cover|blind|shade|lock|gate|garage|siren|media|speaker|climate|ac|button|script|automation|input_boolean|vacuum|water_heater)$/.test(sbKind)) {
      return 'discrete';
    }
    if (tp.startsWith('dev:')) {
      if (/^dev:light\./i.test(tp)) return 'light_zone';
      return 'discrete';
    }
    return 'light_zone';
  }

  function isZoneUsingScenesCommonKnob(pads, z, sharedSurfaceMode) {
    if (!pads || typeof pads !== 'object') return false;
    if (String(sharedSurfaceMode || '').toLowerCase() === 'pinned_stencil') return false;
    const zn = Math.max(1, Math.min(8, Number(z) || 1));
    const zKind = getMultiZoneZoneKind(pads, zn);
    if (zKind === 'scene') return true;
    if (zKind === 'unassigned') {
      for (let i = 1; i <= 8; i++) {
        if (getMultiZoneZoneKind(pads, i) === 'scene') return true;
      }
    }
    return false;
  }

  function _mzExtractContext(remoteModelOrDef, faciaOrPads) {
    const meta = resolveMultiZoneModelMeta(remoteModelOrDef);
    const fp = (faciaOrPads && typeof faciaOrPads === 'object') ? faciaOrPads : {};
    const hasPadsProp = Boolean(fp.pads && typeof fp.pads === 'object');
    const pads = hasPadsProp ? fp.pads : fp;
    let rawMode = String(fp.sharedSurfaceMode || (fp.facia && fp.facia.sharedSurfaceMode) || (remoteModelOrDef && remoteModelOrDef.sharedSurfaceMode) || '').toLowerCase();
    if (rawMode !== 'pinned_stencil' && rawMode !== 'hybrid_zones') {
      const hasScopedRot = Object.keys(pads || {}).some(k => /^z[1-8]_rotary_/i.test(k) && _mzIsNonEmptyPad(pads[k]));
      const isCustomStencil = hasPadsProp && fp.enabled === true && fp.isVirtualTryOut !== true;
      rawMode = (isCustomStencil && meta.maxZones >= 2 && !hasScopedRot) ? 'pinned_stencil' : 'hybrid_zones';
    }
    return { meta, pads: pads || {}, mode: rawMode };
  }

  function compileMultiZoneGroupAcceptMap(remoteModelOrDef, faciaOrPads) {
    const { meta, pads, mode } = _mzExtractContext(remoteModelOrDef, faciaOrPads);
    const maxZones = meta.maxZones;
    const allGroups = [];
    for (let g = 0; g <= maxZones; g++) allGroups.push(g);
    const perZoneGroups = {};
    const padAcceptGroups = {};
    let commonAcceptGroups = [];

    if (mode === 'pinned_stencil') {
      commonAcceptGroups = allGroups.slice();
      Object.keys(pads).forEach(pk => {
        const zm = pk.match(/^zone_(\d+)/i) || pk.match(/^z(\d+)_(?:on|off)$/i);
        if (zm) {
          padAcceptGroups[pk] = [Math.max(0, Math.min(maxZones, Number(zm[1])))];
        } else if (!/^z[1-8]_/i.test(pk)) {
          padAcceptGroups[pk] = allGroups.slice();
        }
      });
    } else {
      commonAcceptGroups = [0];
      const hasAnyScopedShared = Object.keys(pads).some(k => {
        const sm = k.match(/^z([1-8])_(.+)$/i);
        return Boolean(sm && !/^(on|off)$/i.test(sm[2]) && _mzIsNonEmptyPad(pads[k]));
      });
      const anySceneZone = (() => {
        for (let zi = 1; zi <= maxZones; zi++) {
          if (getMultiZoneZoneKind(pads, zi) === 'scene') return true;
        }
        return false;
      })();
      for (let z = 1; z <= maxZones; z++) {
        const hasZScoped = Object.keys(pads).some(k => new RegExp('^z' + z + '_(?!on$|off$).+', 'i').test(k) && _mzIsNonEmptyPad(pads[k]));
        const kind = getMultiZoneZoneKind(pads, z);
        if (kind === 'scene') {
          commonAcceptGroups.push(z);
        } else if (hasZScoped) {
          perZoneGroups[z] = [z];
        } else if (anySceneZone && (kind === 'light_zone' || kind === 'discrete')) {
          perZoneGroups[z] = [z];
        } else if (kind === 'discrete' || kind === 'unassigned') {
          commonAcceptGroups.push(z);
        } else if (!hasAnyScopedShared) {
          commonAcceptGroups.push(z);
        } else {
          perZoneGroups[z] = [z];
        }
      }
      Object.keys(pads).forEach(pk => {
        const zOnly = pk.match(/^zone_(\d+)/i) || pk.match(/^z(\d+)_(?:on|off)$/i);
        if (zOnly) {
          padAcceptGroups[pk] = [Math.max(0, Math.min(maxZones, Number(zOnly[1])))];
          return;
        }
        const zScoped = pk.match(/^z([1-8])_(.+)$/i);
        if (zScoped) {
          const znSc = Number(zScoped[1]);
          if (isZoneUsingScenesCommonKnob(pads, znSc, 'hybrid_zones')) return;
          padAcceptGroups[pk] = [znSc];
          return;
        }
        const normPk = normalizeSharedSurfaceSlotKey(pk);
        const slotGroups = [0];
        for (let z = 1; z <= maxZones; z++) {
          const hasZSlotOverride = Object.keys(pads).some(k => {
            const m = k.match(/^z([1-8])_(.+)$/i);
            if (!m || Number(m[1]) !== z || !_mzIsNonEmptyPad(pads[k])) return false;
            return m[2] === pk || normalizeSharedSurfaceSlotKey(m[2]) === normPk;
          });
          const hasAnyOverrideForSlot = Object.keys(pads).some(k => {
            const m = k.match(/^z([1-8])_(.+)$/i);
            if (!m || !_mzIsNonEmptyPad(pads[k])) return false;
            return m[2] === pk || normalizeSharedSurfaceSlotKey(m[2]) === normPk;
          });
          const zKind = getMultiZoneZoneKind(pads, z);
          if (zKind === 'scene') {
            slotGroups.push(z);
            continue;
          }
          if (hasZSlotOverride) continue;
          if (anySceneZone && (zKind === 'light_zone' || zKind === 'discrete')) continue;
          if (zKind === 'discrete' || zKind === 'unassigned' || !hasAnyOverrideForSlot) {
            slotGroups.push(z);
          }
        }
        padAcceptGroups[pk] = slotGroups;
      });
    }

    return {
      mode,
      maxZones,
      allGroups,
      commonAcceptGroups,
      perZoneGroups,
      padAcceptGroups
    };
  }

  function stampMultiZoneAcceptGroups(remoteModelOrDef, faciaOrPads) {
    const { pads } = _mzExtractContext(remoteModelOrDef, faciaOrPads);
    const cmap = compileMultiZoneGroupAcceptMap(remoteModelOrDef, faciaOrPads);
    const out = {};
    Object.keys(pads).forEach(pk => {
      const p = pads[pk];
      if (!p || typeof p !== 'object') {
        out[pk] = p;
        return;
      }
      const clone = Object.assign({}, p);
      if (Array.isArray(cmap.padAcceptGroups[pk])) {
        clone.acceptGroups = cmap.padAcceptGroups[pk].slice();
      }
      out[pk] = clone;
    });
    return out;
  }

  function _mzFindFirstPad(pads, candidates) {
    for (let i = 0; i < candidates.length; i++) {
      const ck = candidates[i];
      if (pads[ck] && _mzIsNonEmptyPad(pads[ck])) return { key: ck, pad: pads[ck] };
    }
    return null;
  }

  function resolveMultiZoneSharedPad(remoteModelOrDef, faciaOrPads, activeZone, slotKey) {
    const { meta, pads, mode } = _mzExtractContext(remoteModelOrDef, faciaOrPads);
    if (!pads || typeof pads !== 'object') return null;
    const rawKey = String(slotKey || '').trim().replace(/^z[1-8]_/i, '');
    if (!rawKey || _mzIsZonePadKey(rawKey)) return null;
    const normKey = normalizeSharedSurfaceSlotKey(rawKey);
    const aliasList = [];
    const pushUniq = (k) => { if (k && !aliasList.includes(k)) aliasList.push(k); };
    pushUniq(rawKey);
    pushUniq(normKey);
    (MZ_SLOT_ALIASES[rawKey.toLowerCase()] || []).forEach(pushUniq);
    (MZ_SLOT_ALIASES[normKey.toLowerCase()] || []).forEach(pushUniq);

    const cmap = compileMultiZoneGroupAcceptMap(remoteModelOrDef, faciaOrPads);
    const z = Math.max(0, Math.min(meta.maxZones, Number(activeZone) || 0));

    if (mode === 'pinned_stencil') {
      const hit = _mzFindFirstPad(pads, aliasList);
      if (!hit) return null;
      return Object.assign({}, hit.pad, {
        _resolvedKey: hit.key,
        _sharedSurfaceMode: 'pinned_stencil',
        acceptGroups: cmap.allGroups.slice()
      });
    }

    // hybrid_zones mode
    if (z >= 1) {
      const useScenesCommon = isZoneUsingScenesCommonKnob(pads, z, 'hybrid_zones');
      if (useScenesCommon) {
        const commonScHit = _mzFindFirstPad(pads, aliasList);
        if (!commonScHit) return null;
        return Object.assign({}, commonScHit.pad, {
          _resolvedKey: commonScHit.key,
          _sharedSurfaceMode: 'hybrid_zones',
          _scenesCommonKnob: true,
          acceptGroups: (cmap.padAcceptGroups[commonScHit.key] || cmap.commonAcceptGroups || [0]).slice()
        });
      }
      const scopedCandidates = aliasList.map(k => 'z' + z + '_' + k);
      const scopedHit = _mzFindFirstPad(pads, scopedCandidates);
      if (scopedHit) {
        return Object.assign({}, scopedHit.pad, {
          _resolvedKey: scopedHit.key,
          _sharedSurfaceMode: 'hybrid_zones',
          _scenesCommonKnob: false,
          acceptGroups: [z]
        });
      }
      const hasAnyScopedForSlot = Object.keys(pads).some(pk => {
        const m = pk.match(/^z([1-8])_(.+)$/i);
        if (!m || !_mzIsNonEmptyPad(pads[pk])) return false;
        return aliasList.includes(m[2]) || normalizeSharedSurfaceSlotKey(m[2]) === normKey;
      });
      const zKind = getMultiZoneZoneKind(pads, z);
      const anyScZone = [1, 2, 3, 4, 5, 6, 7, 8].some(zi => zi <= meta.maxZones && getMultiZoneZoneKind(pads, zi) === 'scene');
      if ((zKind === 'light_zone' && hasAnyScopedForSlot) || (anyScZone && (zKind === 'light_zone' || zKind === 'discrete'))) {
        return null;
      }
    }
    const commonHit = _mzFindFirstPad(pads, aliasList);
    if (!commonHit) return null;
    return Object.assign({}, commonHit.pad, {
      _resolvedKey: commonHit.key,
      _sharedSurfaceMode: 'hybrid_zones',
      _scenesCommonKnob: false,
      acceptGroups: (cmap.padAcceptGroups[commonHit.key] || cmap.commonAcceptGroups || [0]).slice()
    });
  }

  function resolveZoneRotaryPad(pads, activeZone, gestureKey, opts) {
    if (!pads || typeof pads !== 'object') return null;
    const o = opts && typeof opts === 'object' ? opts : null;
    const sm = String((o && o.sharedSurfaceMode) || '').toLowerCase();
    if (sm === 'pinned_stencil') {
      return resolveMultiZoneSharedPad((o && o.model) || 'K0S', { pads, sharedSurfaceMode: 'pinned_stencil' }, activeZone, gestureKey);
    }
    const g = String(gestureKey || '').replace(/^z[1-4]_/i, '');
    if (!g) return null;
    const z = Math.max(1, Math.min(4, Number(activeZone) || 1));
    if (isZoneUsingScenesCommonKnob(pads, z, sm)) {
      const common = pads[g];
      return _mzIsNonEmptyPad(common) ? Object.assign({}, common, { _resolvedKey: g, _scenesCommonKnob: true }) : null;
    }
    const scopedKey = 'z' + z + '_' + g;
    const scoped = pads[scopedKey];
    if (_mzIsNonEmptyPad(scoped)) {
      return Object.assign({}, scoped, { _resolvedKey: scopedKey, _scenesCommonKnob: false });
    }
    const hasScoped = Object.keys(pads).some(k => /^z[1-4]_rotary_/i.test(k) && _mzIsNonEmptyPad(pads[k]));
    const anySceneZone = [1, 2, 3, 4].some(zi => getMultiZoneZoneKind(pads, zi) === 'scene');
    if (hasScoped || anySceneZone) {
      return null;
    }
    const leg = pads[g];
    return _mzIsNonEmptyPad(leg) ? Object.assign({}, leg, { _resolvedKey: g, _scenesCommonKnob: false }) : null;
  }

  function applyContinuousSurfaceValue(padCfg, rawPctOrDeg, opts) {
    const p = padCfg && typeof padCfg === 'object' ? padCfg : null;
    if (!p) return null;
    const tp = String(p.targetPreset || '');
    const sb = (p.smartBind && typeof p.smartBind === 'object') ? p.smartBind : null;
    if (tp.startsWith('scene:') || tp.startsWith('scene_id:') || (sb && sb.kind === 'scene')) return null;
    const targetId = (sb && (sb.entityId || sb.id || sb.targetKey)) || (tp.startsWith('dev:') ? tp.slice(4) : '');
    if (!targetId) return null;
    const o = opts && typeof opts === 'object' ? opts : {};
    const zh = Boolean(o.isZh);
    const rawAsp = String(p.aspect || (sb && sb.aspect) || '').toLowerCase();
    const rawKind = String((sb && sb.kind) || '').toLowerCase();
    let aspect = rawAsp;
    if (!aspect) {
      if (rawKind === 'cover' || rawKind === 'blind' || rawKind === 'shade') aspect = 'position';
      else if (rawKind === 'fan') aspect = 'fan';
      else if (rawKind === 'media' || rawKind === 'speaker') aspect = 'volume';
      else if (rawKind === 'climate' || rawKind === 'ac') aspect = 'ac';
      else if (o.sourceSlot === 'hue_ring' || o.sourceSlot === 'hue') aspect = 'hue';
      else if (o.sourceSlot === 'cct_bar' || o.sourceSlot === 'kelvin') aspect = 'kelvin';
      else if (o.sourceSlot === 'sat_bar' || o.sourceSlot === 'saturation') aspect = 'saturation';
      else aspect = 'brightness';
    }
    const specMap = {
      position:     { min: 0, max: 100, inv: false, unit: '%', lblEn: 'Blind Height', lblZh: '卷帘高度', emoji: '🪟', kind: 'cover', action: 'set_cover_position', key: 'position' },
      blind:        { min: 0, max: 100, inv: false, unit: '%', lblEn: 'Blind Height', lblZh: '卷帘高度', emoji: '🪟', kind: 'cover', action: 'set_cover_position', key: 'position' },
      position_inv: { min: 0, max: 100, inv: true,  unit: '%', lblEn: 'Blind Height', lblZh: '反向高度', emoji: '🪟', kind: 'cover', action: 'set_cover_position', key: 'position' },
      tilt:         { min: 0, max: 100, inv: false, unit: '%', lblEn: 'Slat Tilt',    lblZh: '百叶角度', emoji: '🪟', kind: 'cover', action: 'tilt',               key: 'tilt' },
      brightness:   { min: 0, max: 100, inv: false, unit: '%', lblEn: 'Brightness',   lblZh: '亮度',     emoji: '💡', kind: 'light', action: 'brightness',         key: 'bri' },
      kelvin:       { min: 2700, max: 6500, inv: false, unit: 'K', lblEn: 'Color Temp', lblZh: '色温',   emoji: '🌡️', kind: 'light', action: 'kelvin',           key: 'kelvin' },
      saturation:   { min: 0, max: 100, inv: false, unit: '%', lblEn: 'Saturation',   lblZh: '饱和度',   emoji: '💧', kind: 'light', action: 'saturation',         key: 'saturation' },
      hue:          { min: 0, max: 359, inv: false, unit: '°', lblEn: 'Hue',          lblZh: '色相',     emoji: '🎨', kind: 'light', action: 'hue',                key: 'hue' },
      fan:          { min: 0, max: 100, inv: false, unit: '%', lblEn: 'Speed',        lblZh: '风速',     emoji: '🌀', kind: 'fan',   action: 'fan',                key: 'speed' },
      volume:       { min: 0, max: 100, inv: false, unit: '%', lblEn: 'Volume',       lblZh: '音量',     emoji: '🔊', kind: 'media', action: 'volume',             key: 'volume' },
      ac:           { min: 16, max: 30, inv: false, unit: '°C', lblEn: 'Temp',        lblZh: '温度',     emoji: '🌡️', kind: 'climate', action: 'ac',               key: 'temp' }
    };
    const spec = specMap[aspect];
    if (!spec) return null;
    const rawNum = Number(rawPctOrDeg);
    let value;
    if (aspect === 'hue') {
      const n = Number.isFinite(rawNum) ? rawNum : 0;
      value = ((Math.round(n) % 360) + 360) % 360;
    } else {
      const clampedPct = Math.max(0, Math.min(100, Number.isFinite(rawNum) ? rawNum : 0));
      const frac = spec.inv ? (1 - clampedPct / 100) : (clampedPct / 100);
      value = Math.round(spec.min + frac * (spec.max - spec.min));
    }
    const patch = { [spec.key]: value };
    if (spec.key === 'bri') { patch.brightness = value; patch.on = value > 0; }
    else if (spec.key === 'kelvin') { patch.colorTemp = value; patch.on = true; }
    else if (spec.key === 'position') { patch.open = value > 0; patch.on = value > 0; }
    else if (spec.key === 'speed') { patch.on = value > 0; }
    else { patch.on = true; }
    const tHint = (sb && sb.targetHint) || p.targetHint || '';
    const store = o.stateStore || null;
    if (store && typeof store.setDeviceState === 'function') {
      try { store.setDeviceState(targetId, patch, tHint || undefined); } catch (_) {}
    } else if (store && typeof store === 'object') {
      store[targetId] = Object.assign({}, store[targetId] || {}, patch);
    }
    const cueEng = o.cueEngine || (typeof MiBoxerCueEngine !== 'undefined' ? MiBoxerCueEngine : null);
    if (cueEng && o.skipCue !== true && typeof cueEng.play === 'function') {
      try {
        if (aspect === 'hue') cueEng.play('wheel_hue_tick', { hueDeg: value });
        else if (value <= spec.min || value >= spec.max) cueEng.play('slider_rail_limit', { valuePct: value });
        else cueEng.play('slider_scrub_tick', { valuePct: value });
      } catch (_) {}
    }
    const rawName = (sb && sb.deviceName) || p.label || targetId;
    const gLbl = o.gestureLabel ? (o.gestureLabel + ' · ') : '';
    const invTag = spec.inv ? (zh ? ' (反向)' : ' (Inv)') : '';
    const hudText = zh
      ? `${gLbl}${spec.emoji} ${rawName} · ${spec.lblZh} ${value}${spec.unit}${invTag}`
      : `${gLbl}${spec.emoji} ${rawName} · ${spec.lblEn} ${value}${spec.unit}${invTag}`;
    return {
      handled: true,
      targetId,
      targetHint: tHint,
      deviceName: rawName,
      kind: rawKind || spec.kind,
      aspect,
      value,
      hudText,
      patch,
      dispatchAction: spec.action,
      acceptGroups: Array.isArray(p.acceptGroups) ? p.acceptGroups.slice() : null
    };
  }

  function stepContinuousRotaryBinding(padCfg, dir, opts) {
    const p = padCfg && typeof padCfg === 'object' ? padCfg : null;
    if (!p) return null;
    const tp = String(p.targetPreset || '');
    const sb = (p.smartBind && typeof p.smartBind === 'object') ? p.smartBind : null;
    if (tp.startsWith('scene:') || tp.startsWith('scene_id:') || (sb && sb.kind === 'scene')) return null;
    const targetId = (sb && (sb.entityId || sb.id || sb.targetKey)) || (tp.startsWith('dev:') ? tp.slice(4) : '');
    if (!targetId) return null;
    const o = opts && typeof opts === 'object' ? opts : {};
    const zh = Boolean(o.isZh);
    const dSign = Number(dir) < 0 ? -1 : 1;
    const rawAsp = String(p.aspect || (sb && sb.aspect) || '').toLowerCase();
    const rawKind = String((sb && sb.kind) || '').toLowerCase();
    const sbFanMode = String((sb && sb.fanMode) || p.fanMode || '').toLowerCase();
    const sbPresets = Array.isArray(sb && sb.presetModes) ? sb.presetModes : (Array.isArray(p.presetModes) ? p.presetModes : []);
    const sbSpdCount = Number((sb && sb.speedCount) || p.speedCount || 0) || 0;
    if ((rawKind === 'fan' || rawAsp === 'fan') && ((sbFanMode === 'preset_speeds' || sbFanMode === 'stepped_speeds') && (sbSpdCount >= 2 || sbPresets.length >= 2) || (sbFanMode === 'preset_modes' && sbPresets.length >= 2))) {
      const storeF = o.stateStore || null;
      const tHintF = (sb && sb.targetHint) || p.targetHint || '';
      const rawNameF = (sb && sb.deviceName) || p.label || targetId;
      const gLblF = o.gestureLabel || (zh ? '○↻ 轻转调节' : '○↻ No-Push Turn');
      const dirChF = dSign > 0 ? '+' : '−';
      const curObj = (storeF && typeof storeF.getDeviceState === 'function')
        ? (storeF.getDeviceState(targetId, tHintF || undefined) || {})
        : ((storeF && typeof storeF === 'object' && storeF[targetId]) ? storeF[targetId] : {});
      if (sbFanMode === 'preset_modes') {
        const list = ['__off__'].concat(sbPresets);
        const curPm = curObj.on === false ? '__off__' : String(curObj.presetMode || curObj.preset_mode || '__off__');
        const curI = Math.max(0, list.findIndex((x) => String(x).toLowerCase() === curPm.toLowerCase()));
        const nextI = Math.max(0, Math.min(list.length - 1, curI + dSign));
        const nextVal = list[nextI];
        const railHitF = nextI === curI && (nextI === 0 || nextI === list.length - 1);
        const patchF = nextVal === '__off__' ? { on: false, presetMode: null, preset_mode: null } : { on: true, presetMode: nextVal, preset_mode: nextVal };
        if (storeF && typeof storeF.setDeviceState === 'function') { try { storeF.setDeviceState(targetId, patchF, tHintF || undefined); } catch (_) {} }
        else if (storeF && typeof storeF === 'object') storeF[targetId] = Object.assign({}, storeF[targetId] || {}, patchF);
        const disp = nextVal === '__off__' ? (zh ? '关' : 'Off') : String(nextVal).replace(/[_-]+/g, ' ').replace(/\b[a-z]/g, (c) => c.toUpperCase());
        return { handled: true, targetId, targetHint: tHintF, deviceName: rawNameF, kind: 'fan', aspect: 'fan', fanMode: sbFanMode, value: nextVal === '__off__' ? 0 : nextI, presetMode: nextVal === '__off__' ? null : nextVal, railHit: railHitF, hudText: `${gLblF} ${dirChF} · 🌀 ${rawNameF} · ${disp}`, patch: patchF, dispatchAction: 'fan_preset' };
      }
      const nSpdF = sbSpdCount >= 2 ? sbSpdCount : sbPresets.length;
      const curIdxF = (curObj.on === false) ? 0 : Math.max(0, Math.min(nSpdF, Number(curObj.speedIndex !== undefined ? curObj.speedIndex : (curObj.speed ? Math.round((Number(curObj.speed) / 100) * nSpdF) : 0))));
      const nextIdxF = Math.max(0, Math.min(nSpdF, curIdxF + dSign));
      const railHitF = nextIdxF === curIdxF && (nextIdxF === 0 || nextIdxF === nSpdF);
      const isPresetSpd = sbFanMode === 'preset_speeds' && sbPresets.length >= 2;
      const nextPresetF = (isPresetSpd && nextIdxF > 0) ? sbPresets[Math.min(sbPresets.length - 1, nextIdxF - 1)] : null;
      const nextPctF = nextIdxF <= 0 ? 0 : (nextIdxF >= nSpdF ? 100 : Math.round((nextIdxF * 100) / nSpdF));
      const patchF = nextIdxF <= 0
        ? { on: false, speedIndex: 0, speed: 0, presetMode: null, preset_mode: null }
        : (isPresetSpd ? { on: true, speedIndex: nextIdxF, presetMode: nextPresetF, preset_mode: nextPresetF } : { on: true, speedIndex: nextIdxF, speed: nextPctF });
      if (storeF && typeof storeF.setDeviceState === 'function') { try { storeF.setDeviceState(targetId, patchF, tHintF || undefined); } catch (_) {} }
      else if (storeF && typeof storeF === 'object') storeF[targetId] = Object.assign({}, storeF[targetId] || {}, patchF);
      const lblF = nextIdxF <= 0 ? (zh ? '关' : 'Off') : (zh ? `${nextIdxF}档` : `Speed ${nextIdxF}`);
      return { handled: true, targetId, targetHint: tHintF, deviceName: rawNameF, kind: 'fan', aspect: 'fan', fanMode: sbFanMode, value: nextIdxF, speedIndex: nextIdxF, presetMode: nextPresetF, railHit: railHitF, hudText: `${gLblF} ${dirChF} · 🌀 ${rawNameF} · ${lblF}`, patch: patchF, dispatchAction: isPresetSpd ? 'fan_preset' : 'fan' };
    }
    let aspect = rawAsp;
    if (!aspect) {
      if (rawKind === 'cover' || rawKind === 'blind' || rawKind === 'shade') aspect = 'position';
      else if (rawKind === 'fan') aspect = 'fan';
      else if (rawKind === 'media' || rawKind === 'speaker') aspect = 'volume';
      else if (rawKind === 'climate' || rawKind === 'ac') aspect = 'ac';
      else aspect = 'brightness';
    }
    const stepPct = (Number.isFinite(Number(o.stepPct)) && Number(o.stepPct) > 0) ? Number(o.stepPct) : 5;
    const specMap = {
      position:     { min: 0, max: 100, step: stepPct, def: 50, inv: false, wrap: false, unit: '%', lblEn: 'Height', lblZh: '卷帘高度', emoji: '🪟', kind: 'cover', action: 'set_cover_position', key: 'position' },
      blind:        { min: 0, max: 100, step: stepPct, def: 50, inv: false, wrap: false, unit: '%', lblEn: 'Height', lblZh: '卷帘高度', emoji: '🪟', kind: 'cover', action: 'set_cover_position', key: 'position' },
      position_inv: { min: 0, max: 100, step: stepPct, def: 50, inv: true,  wrap: false, unit: '%', lblEn: 'Height', lblZh: '反向高度', emoji: '🪟', kind: 'cover', action: 'set_cover_position', key: 'position' },
      tilt:         { min: 0, max: 100, step: 10,      def: 50, inv: false, wrap: false, unit: '%', lblEn: 'Tilt',   lblZh: '百叶角度', emoji: '🪟', kind: 'cover', action: 'tilt',               key: 'tilt' },
      brightness:   { min: 0, max: 100, step: stepPct, def: 50, inv: false, wrap: false, unit: '%', lblEn: 'Brightness', lblZh: '亮度', emoji: '💡', kind: 'light', action: 'brightness',     key: 'bri' },
      kelvin:       { min: 2700, max: 6500, step: 200, def: 4000, inv: false, wrap: false, unit: 'K', lblEn: 'Color Temp', lblZh: '色温', emoji: '🌡️', kind: 'light', action: 'kelvin',       key: 'kelvin' },
      hue:          { min: 0, max: 359, step: 15,      def: 180, inv: false, wrap: true,  unit: '°', lblEn: 'Hue',    lblZh: '色相', emoji: '🎨', kind: 'light', action: 'hue',                key: 'hue' },
      fan:          { min: 0, max: 100, step: 10,      def: 50, inv: false, wrap: false, unit: '%', lblEn: 'Speed',  lblZh: '风速', emoji: '🌀', kind: 'fan',   action: 'fan',                key: 'speed' },
      volume:       { min: 0, max: 100, step: stepPct, def: 40, inv: false, wrap: false, unit: '%', lblEn: 'Volume', lblZh: '音量', emoji: '🔊', kind: 'media', action: 'volume',             key: 'volume' },
      ac:           { min: 16, max: 30, step: 1,       def: 22, inv: false, wrap: false, unit: '°C', lblEn: 'Temp',  lblZh: '温度', emoji: '🌡️', kind: 'climate', action: 'ac',              key: 'temp' }
    };
    const spec = specMap[aspect];
    if (!spec) return null;
    const tHint = (sb && sb.targetHint) || p.targetHint || '';
    const store = o.stateStore || null;
    const isNum = (v) => v !== null && v !== undefined && v !== '' && typeof v !== 'boolean' && Number.isFinite(Number(v));
    const readCur = () => {
      if (store && typeof store.getDeviceState === 'function') {
        const st = store.getDeviceState(targetId, tHint || undefined);
        if (st && typeof st === 'object') {
          if (isNum(st[spec.key])) return Number(st[spec.key]);
          if (spec.key === 'bri' && isNum(st.brightness)) return Number(st.brightness);
          if (spec.key === 'kelvin' && isNum(st.colorTemp)) return Number(st.colorTemp);
        }
      } else if (store && typeof store === 'object' && store[targetId] && isNum(store[targetId][spec.key])) {
        return Number(store[targetId][spec.key]);
      }
      return spec.def;
    };
    const prevVal = readCur();
    const effDelta = (spec.inv ? -dSign : dSign) * spec.step;
    let nextVal = prevVal + effDelta;
    let railHit = false;
    if (spec.wrap) {
      nextVal = ((nextVal % 360) + 360) % 360;
    } else {
      nextVal = Math.max(spec.min, Math.min(spec.max, nextVal));
      railHit = (nextVal === prevVal && (nextVal === spec.min || nextVal === spec.max));
    }
    const patch = { [spec.key]: nextVal };
    if (spec.key === 'bri') { patch.brightness = nextVal; patch.on = nextVal > 0; }
    else if (spec.key === 'kelvin') { patch.colorTemp = nextVal; patch.on = true; }
    else if (spec.key === 'position') { patch.open = nextVal > 0; patch.on = nextVal > 0; }
    else if (spec.key === 'speed') patch.on = nextVal > 0;
    else patch.on = true;
    if (store && typeof store.setDeviceState === 'function') {
      try { store.setDeviceState(targetId, patch, tHint || undefined); } catch (_) {}
    } else if (store && typeof store === 'object') {
      store[targetId] = Object.assign({}, store[targetId] || {}, patch);
    }
    const cueEng = o.cueEngine || (typeof MiBoxerCueEngine !== 'undefined' ? MiBoxerCueEngine : null);
    if (cueEng && o.skipCue !== true && typeof cueEng.play === 'function') {
      try {
        cueEng.play(railHit ? 'slider_rail_limit' : (dSign > 0 ? 'dial_free_cw' : 'dial_free_ccw'), { userGesture: o.userGesture !== false });
      } catch (_) {}
    }
    const rawName = (sb && sb.deviceName) || p.label || targetId;
    const gLbl = o.gestureLabel || (zh ? '○↻ 轻转调节' : '○↻ No-Push Turn');
    const dirCh = dSign > 0 ? '+' : '−';
    const invTag = spec.inv ? (zh ? ' (反向)' : ' (Inv)') : '';
    const railTag = railHit ? (zh ? ' · 已达限位' : ' · Limit') : '';
    const hudText = zh
      ? `${gLbl} ${dirCh} · ${spec.emoji} ${rawName} ${spec.lblZh} ${nextVal}${spec.unit}${invTag}${railTag}`
      : `${gLbl} ${dirCh} · ${spec.emoji} ${rawName} ${spec.lblEn} ${nextVal}${spec.unit}${invTag}${railTag}`;
    return {
      handled: true,
      targetId,
      targetHint: tHint,
      deviceName: rawName,
      kind: rawKind || spec.kind,
      aspect,
      value: nextVal,
      prevValue: prevVal,
      railHit,
      hudText,
      patch,
      dispatchAction: spec.action
    };
  }

  function _mbxNormHexDisplay(h) {
    if (!h) return '';
    var s = String(h).trim();
    if (/^0x/i.test(s)) return '0x' + s.slice(2).toUpperCase();
    return /^[0-9a-f]{1,6}$/i.test(s) ? ('0x' + s.toUpperCase()) : s;
  }

  function _mbxNormalizeRfPkt(packet) {
    if (!packet || typeof packet !== 'object') return {};
    var d = (packet.d && typeof packet.d === 'object') ? packet.d : packet;
    var u = (packet.u && typeof packet.u === 'object') ? packet.u : packet;
    var gi = d.gi !== undefined ? d.gi : (packet.group_id !== undefined ? packet.group_id : (packet.group !== undefined ? packet.group : (u.group_id !== undefined ? u.group_id : 0)));
    var z = Math.max(0, Math.min(8, Number(gi) || 0));
    var st = u.state !== undefined ? String(u.state).toLowerCase() : (packet.state !== undefined ? String(packet.state).toLowerCase() : '');
    var cmd = u.command !== undefined ? String(u.command).toLowerCase() : (packet.command !== undefined ? String(packet.command).toLowerCase() : (packet.cmd !== undefined ? String(packet.cmd).toLowerCase() : (packet.action !== undefined ? String(packet.action).toLowerCase() : '')));
    var briRaw = u.brightness !== undefined ? u.brightness : (u.level !== undefined ? u.level : (packet.brightness !== undefined ? packet.brightness : packet.level));
    var bri = (briRaw !== undefined && briRaw !== null && briRaw !== '' && !isNaN(Number(briRaw))) ? Math.round(Number(briRaw) > 100 ? (Number(briRaw) / 255) * 100 : Number(briRaw)) : null;
    if (bri !== null) bri = Math.max(0, Math.min(100, bri));
    var ctRaw = u.kelvin !== undefined ? u.kelvin : (packet.kelvin !== undefined ? packet.kelvin : (u.color_temp !== undefined ? u.color_temp : packet.color_temp));
    var kelvin = null, kelvinPct = null;
    if (ctRaw !== undefined && ctRaw !== null && ctRaw !== '' && !isNaN(Number(ctRaw))) {
      var nct = Number(ctRaw);
      if (nct > 1000) {
        kelvin = Math.round(nct);
        kelvinPct = Math.round(((kelvin - 2700) / 3800) * 100);
      } else if (nct >= 153 && nct <= 500) {
        kelvin = Math.round(1000000 / nct);
        kelvinPct = Math.round(((370 - nct) / (370 - 153)) * 100);
      } else {
        kelvinPct = Math.round(Math.max(0, Math.min(100, nct)));
        kelvin = Math.round(2700 + (kelvinPct / 100) * 3800);
      }
      kelvin = Math.max(1800, Math.min(10000, kelvin));
      kelvinPct = Math.max(0, Math.min(100, kelvinPct));
    }
    var hueRaw = u.hue !== undefined ? u.hue : (packet.hue !== undefined ? packet.hue : (u.color && u.color.h !== undefined ? u.color.h : undefined));
    var hue = (hueRaw !== undefined && hueRaw !== null && !isNaN(Number(hueRaw))) ? ((Math.round(Number(hueRaw)) % 360) + 360) % 360 : null;
    var satRaw = u.saturation !== undefined ? u.saturation : packet.saturation;
    var sat = (satRaw !== undefined && satRaw !== null && !isNaN(Number(satRaw))) ? Math.max(0, Math.min(100, Math.round(Number(satRaw)))) : null;
    var scRaw = u.scene_id !== undefined ? u.scene_id : (packet.scene_id !== undefined ? packet.scene_id : (u.scene !== undefined ? u.scene : (packet.scene !== undefined ? packet.scene : null)));
    var scMatch = cmd.match(/^(?:save_)?scene_?(\d)$/);
    var v2Dec = String(packet.v2_dec || d.v2_dec || u.v2_dec || '').trim();
    var decBytes = null;
    if (v2Dec) {
      var decM = v2Dec.match(/dec=([0-9A-Fa-f]{2}):([0-9A-Fa-f]{2}):([0-9A-Fa-f]{4}):([0-9A-Fa-f]{2}):([0-9A-Fa-f]{2}):([0-9A-Fa-f]{2}):([0-9A-Fa-f]{2}):([0-9A-Fa-f]{2})/);
      if (decM) {
        decBytes = [parseInt(decM[1], 16), parseInt(decM[2], 16), parseInt(decM[3].slice(0,2), 16), parseInt(decM[3].slice(2,4), 16), parseInt(decM[4], 16), parseInt(decM[5], 16), parseInt(decM[6], 16), parseInt(decM[7], 16), parseInt(decM[8], 16)];
      }
    }
    var rawCmd = (packet.raw_cmd !== undefined && packet.raw_cmd !== null && packet.raw_cmd !== '') ? Number(packet.raw_cmd) : (decBytes ? decBytes[4] : null);
    var rawArg = (packet.raw_arg !== undefined && packet.raw_arg !== null && packet.raw_arg !== '') ? Number(packet.raw_arg) : (decBytes ? decBytes[5] : null);
    var rfSeq = (packet.rf_seq !== undefined && packet.rf_seq !== null && packet.rf_seq !== '') ? (Number(packet.rf_seq) & 0xFF) : (decBytes ? decBytes[6] : null);
    var rawGrp = (packet.raw_grp !== undefined && packet.raw_grp !== null && packet.raw_grp !== '') ? Number(packet.raw_grp) : (decBytes ? decBytes[7] : null);
    var scene = scRaw !== null ? Math.max(1, Math.min(4, Number(scRaw) || 1)) : (scMatch ? Number(scMatch[1]) : ((rawCmd === 0x09 || rawCmd === 0x89) && rawArg !== null && rawArg >= 0 && rawArg <= 3 ? (rawArg + 1) : 0));
    var gesture = String(packet.gesture || u.gesture || '').toLowerCase();
    var longPress = Boolean(packet.long_press || u.long_press || cmd === 'save_scene' || cmd === 'scene_save' || (rawCmd === 0x89) || (gesture === 'long' && scene > 0));
    if (scene > 0 && (!cmd || cmd === 'button_press')) cmd = longPress ? 'save_scene' : 'scene';
    var mode = u.mode !== undefined ? u.mode : (packet.mode !== undefined ? packet.mode : null);
    var evId = Number(packet.event_id !== undefined ? packet.event_id : (packet.seq !== undefined ? packet.seq : 0)) || 0;
    var ageMs = (packet.age_ms !== undefined && packet.age_ms !== null && packet.age_ms !== '' && !isNaN(Number(packet.age_ms))) ? Math.max(0, Number(packet.age_ms)) : null;
    var hwTs = (packet.ts !== undefined && packet.ts !== null && packet.ts !== '' && !isNaN(Number(packet.ts))) ? (Number(packet.ts) >>> 0) : null;
    var hex = _mbxNormHexDisplay(d.hex_id || d.hex || packet.hex_id || packet.hex || (packet.device_id ? ('0x' + Number(packet.device_id).toString(16).toUpperCase().padStart(4, '0')) : ''));
    return { zone: z, state: st, cmd: cmd, gesture: gesture, bri: bri, kelvin: kelvin, kelvinPct: kelvinPct, hue: hue, sat: sat, scene: scene, longPress: longPress, mode: mode, v2Dec: v2Dec, rfSeq: rfSeq, rawCmd: rawCmd, rawArg: rawArg, rawGrp: rawGrp, eventId: evId, ageMs: ageMs, ts: hwTs, hex: hex, source: String(packet.source || '') };
  }

  function describeRfPacketHuman(packet, lang, ctx) {
    var zh = String(lang || '').toLowerCase().startsWith('zh');
    ctx = ctx || {};
    var p = _mbxNormalizeRfPkt(packet);
    var mId = String(ctx.modelId || '').toUpperCase();
    var isK0Face = /^K0(-B|-W)?$/i.test(mId);
    var isK1Face = /^K1(-B|-W)?$/i.test(mId);
    var isHoldCctRot = isK0Face || isK1Face;
    var isRot = Boolean(ctx.isRotary || /^(K[01356]|S[12]|FUT087)(-B|-W)?$/i.test(mId));
    var dir = ctx.dir || (p.cmd === 'brightness_up' || p.cmd === 'temperature_up' ? 'cw' : (p.cmd === 'brightness_down' || p.cmd === 'temperature_down' ? 'ccw' : ''));
    var zLbl = p.zone > 0 ? (zh ? ('分区 ' + p.zone + ' ') : ('Zone ' + p.zone + ' ')) : (zh ? '总控 ' : 'Master ');
    var isExplicitPushTurn = (p.cmd === 'rotary_turn_pushed' || p.gesture === 'push_turn');
    var isK0CctTurn = (isHoldCctRot && !isExplicitPushTurn && (p.kelvin !== null || p.cmd === 'temperature_up' || p.cmd === 'temperature_down'));
    var isPushTurn = isExplicitPushTurn || (!isHoldCctRot && isRot && (p.kelvin !== null || p.cmd === 'temperature_up' || p.cmd === 'temperature_down'));
    var isFreeTurn = (p.cmd === 'rotary_turn_free' || p.gesture === 'turn' || (isRot && (p.bri !== null || p.cmd === 'brightness_up' || p.cmd === 'brightness_down')));
    if (p.scene > 0 || p.cmd === 'scene' || p.cmd === 'scene_recall' || p.cmd === 'save_scene' || p.cmd === 'scene_save') {
      var sn = p.scene > 0 ? p.scene : 1;
      if (p.longPress || p.cmd === 'save_scene' || p.cmd === 'scene_save') {
        return zh ? ('▣ 场景 ' + sn + ' 长按保存') : ('▣ Scene ' + sn + ' Long-Hold (Save)');
      }
      return zh ? ('▣ 场景 ' + sn + ' 按键按下') : ('▣ Scene ' + sn + ' Pressed');
    }
    if (isK0CctTurn) {
      var cwK = dir !== 'ccw';
      var kTxtK = p.kelvin !== null ? ((p.kelvin >= 4500 ? (zh ? '冷白 ' : 'Cool ') : (zh ? '暖白 ' : 'Warm ')) + p.kelvin + 'K') : (cwK ? (zh ? '偏冷白' : 'Cooler') : (zh ? '偏暖白' : 'Warmer'));
      return (cwK ? '↻ ' : '↺ ') + (zh ? ('色温' + (cwK ? '调冷' : '调暖') + ' · ' + kTxtK) : ('Color Temp ' + (cwK ? 'Cooler' : 'Warmer') + ' · ' + kTxtK));
    }
    if (isPushTurn) {
      var cwP = dir !== 'ccw';
      var kTxt = p.kelvin !== null ? ((p.kelvin >= 4500 ? (zh ? '冷白 ' : 'Cool ') : (zh ? '暖白 ' : 'Warm ')) + p.kelvin + 'K') : (cwP ? (zh ? '偏冷白' : 'Cooler') : (zh ? '偏暖白' : 'Warmer'));
      return (cwP ? '⬇↻ ' : '⬇↺ ') + (zh ? (cwP ? '按住顺时针旋转 · ' : '按住逆时针旋转 · ') : (cwP ? 'Push & Turn Clockwise · ' : 'Push & Turn Counter-Clockwise · ')) + kTxt;
    }
    if (isFreeTurn) {
      var cwF = dir !== 'ccw';
      var bTxt = p.bri !== null ? ((zh ? '亮度 ' : 'Brightness ') + p.bri + '%') : (cwF ? (zh ? '调亮' : 'Brighter') : (zh ? '调暗' : 'Dimmer'));
      return (cwF ? '↻ ' : '↺ ') + (zh ? (cwF ? '旋钮顺时针 · ' : '旋钮逆时针 · ') : (cwF ? 'Knob Turned Clockwise · ' : 'Knob Turned Counter-Clockwise · ')) + bTxt;
    }
    if (p.cmd === 'rotary_push_2x' || p.cmd === 'double_click' || p.gesture === 'double') return zh ? '●● 中心旋钮双击' : '●● Center Knob Double-Pressed';
    if (p.cmd === 'rotary_hold' || p.cmd === 'long_hold' || p.gesture === 'long') return zh ? '⏱ 中心旋钮长按 · 夜灯' : '⏱ Center Knob Held · Night Light';
    if (p.cmd === 'rotary_push_1x' || p.cmd === 'short_click' || p.gesture === 'short') {
      return zh ? ('● 中心旋钮短按' + (p.state === 'off' ? ' · 关' : (p.state === 'on' ? ' · 开' : ''))) : ('● Center Knob Pressed' + (p.state === 'off' ? ' · OFF' : (p.state === 'on' ? ' · ON' : '')));
    }
    if (p.cmd === 'night_mode' || p.cmd === 'night') return '▣ ' + zLbl + (zh ? '夜灯按键按下' : 'Night Light Pressed');
    if (p.cmd === 'set_white' || p.cmd === 'white_mode' || p.cmd === 'white') return '▣ ' + zLbl + (zh ? '白光按键按下' : 'White Mode Pressed');
    if (p.cmd === 'pair' || p.cmd === 'link') return '▣ ' + zLbl + (zh ? '配对键' : 'Link Signal');
    if (p.cmd === 'unpair' || p.cmd === 'unlink') return '▣ ' + zLbl + (zh ? '解绑键' : 'Unlink Signal');
    if (p.cmd === 'brightness_up' || p.cmd === 'bri_up') return '━●━━ ' + zLbl + (zh ? '亮度调高' : 'Brightness Up');
    if (p.cmd === 'brightness_down' || p.cmd === 'bri_down') return '━●━━ ' + zLbl + (zh ? '亮度调低' : 'Brightness Down');
    if (p.cmd === 'temperature_up' || p.cmd === 'cct_up' || p.cmd === 'color_temp_up') return '━●━━ ' + zLbl + (zh ? '色温偏冷' : 'Color Temp Cooler');
    if (p.cmd === 'temperature_down' || p.cmd === 'cct_down' || p.cmd === 'color_temp_down') return '━●━━ ' + zLbl + (zh ? '色温偏暖' : 'Color Temp Warmer');
    if (p.cmd === 'next_mode' || p.cmd === 'mode_next' || p.cmd === 'mode') return '▣ ' + zLbl + (zh ? '动态模式切换' : 'Mode Next Pressed');
    if (p.cmd === 'previous_mode' || p.cmd === 'mode_prev') return '▣ ' + zLbl + (zh ? '上一动态模式' : 'Mode Previous Pressed');
    if (p.cmd === 'speed_up' || p.cmd === 'mode_speed_up') return '▣ ' + zLbl + (zh ? '动态加速 (S+)' : 'Speed Up Pressed');
    if (p.cmd === 'speed_down' || p.cmd === 'mode_speed_down') return '▣ ' + zLbl + (zh ? '动态减速 (S-)' : 'Speed Down Pressed');
    if (p.bri !== null) return '━●━━ ' + (zh ? ('亮度滑条 · ' + p.bri + '%') : ('Brightness Slider · ' + p.bri + '%'));
    if (p.kelvin !== null) return '━●━━ ' + (zh ? ('色温滑条 · ' + p.kelvin + 'K') : ('Color Temp Slider · ' + p.kelvin + 'K'));
    if (p.hue !== null) return '🎨 ' + (zh ? ('色轮触控 · 色相 ' + p.hue + '°') : ('Color Wheel · Hue ' + p.hue + '°'));
    if (p.sat !== null) return '━●━━ ' + (zh ? ('饱和度滑条 · ' + p.sat + '%') : ('Saturation Slider · ' + p.sat + '%'));
    if (p.mode !== null && p.mode !== '') return '▣ ' + zLbl + (zh ? ('模式 ' + p.mode) : ('Mode ' + p.mode));
    if (p.state === 'on' || p.cmd === 'on' || p.cmd === 'zone_on' || p.cmd === 'all_on') {
      if (isRot && p.zone <= 1 && isHoldCctRot) return zh ? '● 中心旋钮短按 · 开' : '● Center Knob Pressed · ON';
      return p.zone > 0 ? ('▣ ' + zLbl + (zh ? 'ON 按下' : 'ON Pressed')) : (zh ? '▣ 总控全开 (ON) 按下' : '▣ Master All ON Pressed');
    }
    if (p.state === 'off' || p.cmd === 'off' || p.cmd === 'zone_off' || p.cmd === 'all_off') {
      if (isRot && p.zone <= 1 && isHoldCctRot) return zh ? '● 中心旋钮短按 · 关' : '● Center Knob Pressed · OFF';
      return p.zone > 0 ? ('▣ ' + zLbl + (zh ? 'OFF 按下' : 'OFF Pressed')) : (zh ? '▣ 总控全关 (OFF) 按下' : '▣ Master All OFF Pressed');
    }
    if (p.cmd === 'toggle') return isRot ? (zh ? '● 中心旋钮短按 · 切换' : '● Center Knob Pressed · Toggle') : ('▣ ' + zLbl + (zh ? '开关切换' : 'Toggle Pressed'));
    if (p.rawCmd !== null && p.rawCmd >= 0 && (!p.cmd || p.cmd === 'button_press' || /^raw_btn_/.test(p.cmd))) {
      return '▣ ' + (zh ? '未知射频 ' : 'Unknown RF ') + 'cmd=0x' + Number(p.rawCmd).toString(16).toUpperCase().padStart(2, '0') + ' arg=0x' + Number(p.rawArg || 0).toString(16).toUpperCase().padStart(2, '0');
    }
    return p.zone > 0 ? ('▣ ' + zLbl + (zh ? '按键响应' : 'Button Pressed')) : (zh ? '▣ 遥控按键响应' : '▣ Button Pressed');
  }

  function _mbxBaseCenter(el) {
    if (!el) return { cx: 100, cy: 100, b: null };
    if (el.__mbxBaseCenter) return el.__mbxBaseCenter;
    var b = null;
    try { if (typeof el.getBBox === 'function') b = el.getBBox(); } catch (_) {}
    var info = (b && b.width > 0 && b.height > 0) ? { cx: b.x + b.width / 2, cy: b.y + b.height / 2, b: b } : { cx: 100, cy: 100, b: null };
    el.__mbxBaseCenter = info;
    return info;
  }

  function _mbxEnsureLayer(svgEl, attr) {
    var g = svgEl.querySelector('[' + attr + '="1"]');
    if (!g) {
      g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      g.setAttribute(attr, '1');
      g.setAttribute('pointer-events', 'none');
      svgEl.appendChild(g);
    }
    return g;
  }

  function _mbxArcPath(cx, cy, r, a0Deg, a1Deg) {
    var r0 = (a0Deg - 90) * Math.PI / 180, r1 = (a1Deg - 90) * Math.PI / 180;
    var x0 = cx + r * Math.cos(r0), y0 = cy + r * Math.sin(r0);
    var x1 = cx + r * Math.cos(r1), y1 = cy + r * Math.sin(r1);
    var lg = Math.abs(a1Deg - a0Deg) > 180 ? 1 : 0;
    var sw = a1Deg >= a0Deg ? 1 : 0;
    return 'M ' + x0.toFixed(1) + ' ' + y0.toFixed(1) + ' A ' + r.toFixed(1) + ' ' + r.toFixed(1) + ' 0 ' + lg + ' ' + sw + ' ' + x1.toFixed(1) + ' ' + y1.toFixed(1);
  }

  var _MBX_KNOB_CAL_PREFIX = 'mlrs_knob_cal_v1:';
  var _MBX_DEFAULT_DEG_PER_PCT = 2.4;
  var _MBX_DEFAULT_DEG_PER_STEP = 12.0; // K0/K0S/K1 30 detents/rev verified live on 0x5C7F

  function isRotaryModel(modelId) {
    return /^(K0|K0S|K1|K2|K2S|K3|K3P|K3S|K5|K6|FUT087|S1|S2)(-B|-W)?$/i.test(String(modelId || '').trim());
  }

  function formatClockAngle(deg, lang) {
    var norm = ((Number(deg) || 0) % 360 + 360) % 360;
    var zh = String(lang || '').toLowerCase().startsWith('zh');
    if (norm < 0.5 || norm > 359.5) {
      return (zh ? '旋钮指向 12:00 (0°)' : 'Knob Pointer: 12:00 (0°)');
    }
    var signed = norm > 180 ? norm - 360 : norm;
    var totalMin = Math.round((norm / 360) * 720) % 720;
    var hr = Math.floor(totalMin / 60);
    if (hr === 0) hr = 12;
    var mn = totalMin % 60;
    var mnStr = mn < 10 ? ('0' + mn) : String(mn);
    var signStr = Math.round(signed) === 0 ? '0°' : ((signed > 0 ? '+' : '') + Math.round(signed) + '°');
    return (zh ? '旋钮指向 ' : 'Knob Pointer: ') + hr + ':' + mnStr + ' (' + signStr + ')';
  }

  function getKnobCalibration(key, modelId) {
    var k = String(key || '').trim();
    var mId = modelId || (/^model:/i.test(k) ? k.slice(6) : 'K0');
    var dps = getRotaryDegPerStep(mId);
    var dpp = getRotaryDegPerPct(mId);
    var theta = 0;
    var upd = 0;
    if (k) {
      try {
        var raw = typeof localStorage !== 'undefined' ? localStorage.getItem(_MBX_KNOB_CAL_PREFIX + k) : null;
        if (raw) {
          var obj = JSON.parse(raw);
          if (obj && typeof obj === 'object') {
            theta = Number(obj.thetaDeg) || 0;
            upd = Number(obj.updatedAt) || 0;
          }
        }
      } catch (_) {}
    }
    return { thetaDeg: theta, degPerPct: dpp, degPerStep: dps, v: 2, updatedAt: upd };
  }

  function saveKnobCalibration(key, patch, modelId) {
    var k = String(key || '').trim();
    var mId = modelId || (/^model:/i.test(k) ? k.slice(6) : 'K0');
    var prev = getKnobCalibration(k, mId);
    var next = {
      thetaDeg: patch && patch.thetaDeg !== undefined ? Number(patch.thetaDeg) || 0 : prev.thetaDeg,
      v: 2,
      updatedAt: Date.now()
    };
    if (k && typeof localStorage !== 'undefined') {
      try { localStorage.setItem(_MBX_KNOB_CAL_PREFIX + k, JSON.stringify(next)); } catch (_) {}
    }
    return { thetaDeg: next.thetaDeg, degPerPct: prev.degPerPct, degPerStep: prev.degPerStep, v: 2, updatedAt: next.updatedAt };
  }

  function _mbxEnsureKinState(svgEl, calKey, modelId) {
    var mId = modelId || (svgEl && svgEl.getAttribute && svgEl.getAttribute('data-k0-layout') === 'k0' ? 'K0' : (svgEl && svgEl.getAttribute && svgEl.getAttribute('data-k0-layout') === 'k0s' ? 'K0S' : (svgEl && svgEl.getAttribute && svgEl.getAttribute('data-k1-layout') === 'k1' ? 'K1' : '')));
    var defDps = mId ? getRotaryDegPerStep(mId) : _MBX_DEFAULT_DEG_PER_STEP;
    var defDpp = mId ? getRotaryDegPerPct(mId) : _MBX_DEFAULT_DEG_PER_PCT;
    var st = svgEl.__mbxKinState || (svgEl.__mbxKinState = {
      thetaDeg: 0, degPerPct: defDpp, degPerStep: defDps,
      lastBri: null, lastKelv: null, lastHue: null, lastSat: null, lastVal: null,
      pendingBriDelta: 0, pendingKelvDelta: 0,
      lastEvTs: null, lastTurnEvTs: null, lastMidValSteps: 1, lastTurnTs: 0, lastTurnDir: 0,
      lastV2Dec: '', lastV2Ts: 0, lastRfSeq: null, lastRfSeqTs: 0,
      endStopCount: 0, lastEndStopSig: '', lastEndStopTs: 0,
      armedZero: false, scaleCalStart: null, calActive: false, calClicks: 0, calStartVal: null, calLastVal: null,
      calKey: '', calLoaded: false, modelId: mId,
      pushT: null, pressT: null, ledT: null, trT: null, btnEl: null, btnT: null
    });
    if (mId) {
      st.modelId = mId;
      st.degPerStep = defDps;
      st.degPerPct = defDpp;
    }
    if (calKey && (!st.calLoaded || st.calKey !== calKey)) {
      st.calKey = calKey;
      st.calLoaded = true;
      var saved = getKnobCalibration(calKey, mId || st.modelId);
      st.degPerPct = saved.degPerPct;
      st.degPerStep = saved.degPerStep;
      if (!st.userRotated) st.thetaDeg = saved.thetaDeg;
    }
    return st;
  }

  function _mbxGetRotaryEl(svgEl) {
    if (!svgEl || typeof svgEl.querySelector !== 'function') return null;
    return svgEl.querySelector('[data-rotary-ring="1"], [data-rotary-ring="outer"], [data-k6-outer-ring="1"]')
      || svgEl.querySelector('[data-rotary-dial="1"]')
      || svgEl.querySelector('[data-rotary-knob="cap"]');
  }

  function _mbxApplyKnobDom(svgEl, el, theta, scale, shadow) {
    if (!svgEl || !el) return;
    var c = _mbxBaseCenter(el);
    el.setAttribute('transform', 'rotate(' + theta.toFixed(1) + ' ' + c.cx.toFixed(1) + ' ' + c.cy.toFixed(1) + ')');
    el.style.transformOrigin = c.cx.toFixed(1) + 'px ' + c.cy.toFixed(1) + 'px';
    el.style.transition = 'transform 170ms cubic-bezier(0.22,1,0.36,1), filter 150ms ease';
    el.style.transform = 'rotate(' + theta.toFixed(1) + 'deg) scale(' + scale + ')';
    el.style.filter = shadow ? 'brightness(0.88) drop-shadow(0 0 2px rgba(15,23,42,0.55))' : '';
    svgEl.setAttribute('data-mbx-kin-theta', String(Number(theta.toFixed(1))));
    svgEl.setAttribute('data-mbx-live-angle', String(Math.round(theta)));
    svgEl.setAttribute('data-mbx-kin-plunger-scale', String(scale));
  }

  function setKnobAngle(svgEl, thetaDeg, opts) {
    opts = opts || {};
    if (!svgEl) return null;
    var st = _mbxEnsureKinState(svgEl, opts.remoteKey || '');
    st.thetaDeg = Number(thetaDeg) || 0;
    st.userRotated = true;
    st.pendingBriDelta = 0;
    st.pendingKelvDelta = 0;
    st.lastTurnEvTs = null;
    st.lastMidValSteps = 1;
    st.lastTurnTs = 0;
    st.lastTurnDir = 0;
    st.endStopCount = 0;
    svgEl.removeAttribute('data-mbx-endstop-drift');
    var rotEl = _mbxGetRotaryEl(svgEl);
    if (rotEl) _mbxApplyKnobDom(svgEl, rotEl, st.thetaDeg, 1, false);
    if (opts.markZeroed || Math.abs(((st.thetaDeg % 360) + 360) % 360) < 0.5) {
      svgEl.setAttribute('data-mbx-calibrated-zero', '1');
    }
    if (opts.persist !== false && (opts.remoteKey || st.calKey)) {
      saveKnobCalibration(opts.remoteKey || st.calKey, { thetaDeg: st.thetaDeg }, st.modelId);
    }
    return { thetaDeg: st.thetaDeg, degPerPct: st.degPerPct, degPerStep: st.degPerStep };
  }

  function armKnobZero(svgEl, remoteKey, onCalibrated) {
    if (!svgEl) return false;
    var st = _mbxEnsureKinState(svgEl, remoteKey || '');
    st.armedZero = true;
    st.onCalibrated = typeof onCalibrated === 'function' ? onCalibrated : null;
    svgEl.setAttribute('data-mbx-zero-armed', '1');
    return true;
  }

  function startHalfTurnScale(svgEl, remoteKey) {
    if (!svgEl) return null;
    var st = _mbxEnsureKinState(svgEl, remoteKey || '');
    st.calActive = true;
    st.calClicks = 0;
    st.calStartVal = st.lastVal !== null ? st.lastVal : (st.lastBri !== null ? st.lastBri : st.lastKelv);
    st.calLastVal = st.calStartVal;
    st.scaleCalStart = st.calStartVal;
    st.thetaDeg = 0;
    st.userRotated = true;
    var rotEl = _mbxGetRotaryEl(svgEl);
    if (rotEl) _mbxApplyKnobDom(svgEl, rotEl, 0, 1, false);
    svgEl.setAttribute('data-mbx-scale-cal-active', '1');
    return { startVal: st.calStartVal, calClicks: 0, calActive: true };
  }

  function lockHalfTurnScale(svgEl, remoteKey) {
    if (!svgEl) return null;
    var st = _mbxEnsureKinState(svgEl, remoteKey || '');
    if (st.calClicks < 2) {
      return { ok: false, reason: 'need_clicks', calClicks: st.calClicks, degPerPct: st.degPerPct, degPerStep: st.degPerStep };
    }
    var dps = Math.max(5.0, Math.min(45.0, Number((180 / st.calClicks).toFixed(2))));
    var curr = st.calLastVal !== null ? st.calLastVal : (st.lastVal !== null ? st.lastVal : (st.lastBri !== null ? st.lastBri : st.lastKelv));
    var start = st.calStartVal;
    var delta = (start !== null && curr !== null) ? Math.abs(curr - start) : 0;
    var dpp = (delta >= 10)
      ? Math.max(1.2, Math.min(12.0, Number((180 / delta).toFixed(2))))
      : Math.max(1.2, Math.min(12.0, Number((dps / 5).toFixed(2))));
    st.degPerStep = dps;
    st.degPerPct = dpp;
    st.thetaDeg = 180;
    var clicks = st.calClicks;
    st.calActive = false;
    st.calClicks = 0;
    st.scaleCalStart = null;
    svgEl.removeAttribute('data-mbx-scale-cal-active');
    var rotEl = _mbxGetRotaryEl(svgEl);
    if (rotEl) _mbxApplyKnobDom(svgEl, rotEl, 180, 1, false);
    if (remoteKey || st.calKey) {
      saveKnobCalibration(remoteKey || st.calKey, { thetaDeg: 180, degPerPct: dpp, degPerStep: dps });
    }
    return { ok: true, calClicks: clicks, degPerStep: dps, degPerPct: dpp, startVal: start, endVal: curr, delta: delta };
  }

  function applyLiveRfPacketToSvg(svgEl, packet, opts) {
    opts = opts || {};
    var p = _mbxNormalizeRfPkt(packet);
    if (!svgEl || typeof svgEl.querySelector !== 'function') {
      return { matched: false, targetKey: '', humanText: describeRfPacketHuman(packet, opts.lang, opts), zone: p.zone };
    }
    var ns = 'http://www.w3.org/2000/svg';
    var calKey = opts.remoteKey || (p.hex ? ('rf:' + p.hex) : (opts.modelId ? ('model:' + String(opts.modelId).toUpperCase()) : ''));
    var st = _mbxEnsureKinState(svgEl, calKey, opts.modelId);
    if (opts.degPerPct !== undefined && Number(opts.degPerPct) >= 1.2 && Number(opts.degPerPct) <= 12.0) {
      st.degPerPct = Number(opts.degPerPct);
    }
    var outerRingEl = svgEl.querySelector('[data-rotary-ring="1"], [data-rotary-ring="outer"], [data-k6-outer-ring="1"]');
    var dialEl = !outerRingEl ? (svgEl.querySelector('[data-rotary-dial="1"]') || svgEl.querySelector('[data-rotary-knob="cap"]')) : null;
    var rotEl = outerRingEl || dialEl;
    var isK6Outer = Boolean(outerRingEl);
    var isRotaryHw = Boolean(rotEl);
    var isK0Face = svgEl.getAttribute('data-k0-layout') === 'k0' || /^K0(-B|-W)?$/i.test(String(opts.modelId || ''));
    var isK1Face = svgEl.getAttribute('data-k1-layout') === 'k1' || /^K1(-B|-W)?$/i.test(String(opts.modelId || ''));
    var isHoldCctRot = isK0Face || isK1Face;
    var effScene = p.scene > 0 ? p.scene : ((isK0Face && p.mode !== null && p.mode !== '' && Number(p.mode) >= 1 && Number(p.mode) <= 4) ? Number(p.mode) : 0);

    // Strict hardware rf_seq burst-repeat dedupe using ESP32 millis() ev.ts whenever present
    var nowDedTs = Date.now();
    var hasEvTs = (p.ts !== null);
    var hwTs = hasEvTs ? p.ts : ((p.ageMs !== null) ? (nowDedTs - p.ageMs) : nowDedTs);
    var calcTsGap = function (prevTs, curTs) {
      if (prevTs === null || curTs === null) return 9999;
      if (hasEvTs) {
        var d = (curTs - prevTs) >>> 0;
        return d > 0x7FFFFFFF ? 9999 : d;
      }
      return Math.max(0, curTs - prevTs);
    };
    var seqSteps = 1;
    if (p.rfSeq !== null) {
      var prevSeqTs = hasEvTs ? st.lastEvTs : st.lastRfSeqTs;
      var seqGapMs = calcTsGap(prevSeqTs, hwTs);
      if (st.lastRfSeq !== null && st.lastRfSeq === p.rfSeq && seqGapMs < 1000) {
        return {
          matched: true, deduped: true, targetKey: svgEl.getAttribute('data-mbx-live-active-surface') || '',
          humanText: describeRfPacketHuman(packet, opts.lang, { modelId: opts.modelId || '', isRotary: isRotaryHw }),
          zone: p.zone, activeSurface: svgEl.getAttribute('data-mbx-live-active-surface') || '',
          thetaDeg: st.thetaDeg, degPerPct: st.degPerPct, degPerStep: st.degPerStep,
          calClicks: st.calClicks, calActive: st.calActive, dir: svgEl.getAttribute('data-mbx-kin-dir') || 'cw'
        };
      }
      if (st.lastRfSeq !== null) {
        var rawDiff = (p.rfSeq - st.lastRfSeq) & 0xFF;
        if (seqGapMs <= 120000 && rawDiff >= 1 && rawDiff <= 6) {
          seqSteps = rawDiff;
        } else if (seqGapMs <= 5000 && rawDiff >= 1 && rawDiff <= 12) {
          seqSteps = rawDiff;
        } else {
          seqSteps = 1;
        }
      }
      st.lastRfSeq = p.rfSeq;
      st.lastRfSeqTs = hwTs;
      if (hasEvTs) st.lastEvTs = p.ts;
    } else if (p.v2Dec && st.lastV2Dec && p.v2Dec === st.lastV2Dec && calcTsGap(st.lastV2Ts, hwTs) < 750) {
      return {
        matched: true, deduped: true, targetKey: svgEl.getAttribute('data-mbx-live-active-surface') || '',
        humanText: describeRfPacketHuman(packet, opts.lang, { modelId: opts.modelId || '', isRotary: isRotaryHw }),
        zone: p.zone, activeSurface: svgEl.getAttribute('data-mbx-live-active-surface') || '',
        thetaDeg: st.thetaDeg, degPerPct: st.degPerPct, degPerStep: st.degPerStep,
        calClicks: st.calClicks, calActive: st.calActive, dir: svgEl.getAttribute('data-mbx-kin-dir') || 'cw'
      };
    }
    if (p.v2Dec) { st.lastV2Dec = p.v2Dec; st.lastV2Ts = hwTs; }

    var target = null, targetKey = '';
    var pick = function (sel, key) {
      if (target) return;
      try { var el = svgEl.querySelector(sel); if (el) { target = el; targetKey = key; } } catch (_) {}
    };
    var isOn = p.state === 'on' || p.cmd === 'on' || p.cmd === 'zone_on' || p.cmd === 'all_on';
    var isOff = p.state === 'off' || p.cmd === 'off' || p.cmd === 'zone_off' || p.cmd === 'all_off';
    var isExplicitPushTurn = (p.cmd === 'rotary_turn_pushed' || p.gesture === 'push_turn');
    var isK0CctTurn = (isHoldCctRot && !isExplicitPushTurn && !isK6Outer && (p.kelvinPct !== null || p.cmd === 'temperature_up' || p.cmd === 'temperature_down'));
    var isPushTurn = isExplicitPushTurn || (!isHoldCctRot && isRotaryHw && !isK6Outer && (p.kelvinPct !== null || p.cmd === 'temperature_up' || p.cmd === 'temperature_down'));
    var isFreeTurn = isK0CctTurn || (p.cmd === 'rotary_turn_free' || p.gesture === 'turn' || (isRotaryHw && (p.bri !== null || p.cmd === 'brightness_up' || p.cmd === 'brightness_down' || (isK6Outer && (p.kelvinPct !== null || p.hue !== null || p.sat !== null || p.cmd === 'temperature_up' || p.cmd === 'temperature_down')))));
    var isDouble = (p.cmd === 'rotary_push_2x' || p.cmd === 'double_click' || p.gesture === 'double');
    var isLong = (p.cmd === 'rotary_hold' || p.cmd === 'long_hold' || (p.gesture === 'long' && effScene === 0));
    var isShort = (p.cmd === 'rotary_push_1x' || p.cmd === 'short_click' || p.gesture === 'short');

    if (isK0CctTurn) {
      pick('[data-pad-key="rotary_turn_pushed"],[data-rotary-dial="1"]', 'rotary_turn_pushed');
    } else if (p.cmd && p.cmd !== 'button_press') {
      pick('[data-surface-id="' + p.cmd + '"]', p.cmd);
      pick('[data-pad-key="' + p.cmd + '"]', p.cmd);
      pick('[data-act="' + p.cmd + '"]', p.cmd);
    }
    if (effScene > 0) {
      pick('[data-surface-id="scene_' + effScene + '"],[data-pad-key="scene_' + effScene + '"],[data-scene="' + effScene + '"],[data-act="scene_' + effScene + '"]', 'scene_' + effScene);
    }
    if (isPushTurn || isK0CctTurn) pick('[data-pad-key="rotary_turn_pushed"],[data-rotary-dial="1"]', 'rotary_turn_pushed');
    if (isFreeTurn && !isK0CctTurn) pick('[data-pad-key="rotary_turn_free"],[data-rotary-ring="1"],[data-rotary-dial="1"]', 'rotary_turn_free');
    if (isDouble) pick('[data-pad-key="rotary_push_2x"],[data-rotary-dial="1"]', 'rotary_push_2x');
    if (isLong) pick('[data-pad-key="rotary_hold"],[data-act="night_mode"],[data-act="night"],[data-rotary-dial="1"]', 'rotary_hold');
    if (isShort) pick('[data-pad-key="rotary_push_1x"],[data-rotary-knob="cap"]', 'rotary_push_1x');
    if (p.zone > 0 && effScene === 0) {
      if (isOn) pick('[data-zone="' + p.zone + '"][data-act="zone_on"],[data-zone="' + p.zone + '"][data-act="on"],[data-pad-key="z' + p.zone + '_on"]', 'zone_' + p.zone + '_on');
      if (isOff) pick('[data-zone="' + p.zone + '"][data-act="zone_off"],[data-zone="' + p.zone + '"][data-act="off"],[data-pad-key="z' + p.zone + '_off"]', 'zone_' + p.zone + '_off');
      pick('[data-pad-key="zone_' + p.zone + '"],[data-pad-key="z' + p.zone + '"],[data-zone="' + p.zone + '"],[data-pad-key="s' + p.zone + '"],[data-pad-key="paddle_' + p.zone + '"],[data-act="s' + p.zone + '"],[data-act="zone_' + p.zone + '"]', 'zone_' + p.zone);
    }
    if (p.cmd === 'night_mode' || p.cmd === 'night') pick('[data-act="night_mode"],[data-act="night"]', 'night_mode');
    if (p.cmd === 'set_white' || p.cmd === 'white' || p.cmd === 'white_mode') pick('[data-act="set_white"],[data-act="white"],[data-pad-key="white"]', 'white');
    if (p.cmd === 'next_mode' || p.cmd === 'mode_next' || p.cmd === 'mode') pick('[data-act="mode"],[data-act="next_mode"],[data-pad-key="mode"]', 'mode');
    if (p.cmd === 'speed_up' || p.cmd === 'mode_speed_up') pick('[data-act="mode_speed_up"],[data-act="speed_up"],[data-pad-key="speed_up"]', 'speed_up');
    if (p.cmd === 'speed_down' || p.cmd === 'mode_speed_down') pick('[data-act="mode_speed_down"],[data-act="speed_down"],[data-pad-key="speed_down"]', 'speed_down');
    if (p.cmd === 'brightness_up' || p.cmd === 'bri_up') pick('[data-act="brightness_up"],[data-act="ring_bri_up"],[data-pad-key="bri_up"]', 'bri_up');
    if (p.cmd === 'brightness_down' || p.cmd === 'bri_down') pick('[data-act="brightness_down"],[data-act="ring_bri_down"],[data-pad-key="bri_down"]', 'bri_down');
    if (p.kelvinPct !== null || p.cmd === 'temperature_up' || p.cmd === 'temperature_down') {
      pick('[data-slider-track="kelvin"]', 'kelvin');
      pick('[data-act="kelvin"],[data-act="color_temp"],[data-act="ring_cct_plus"],[data-act="ring_cct_minus"],[data-act="cct_key"],[data-dual-slider="1"]', 'kelvin');
    }
    if (p.hue !== null) {
      pick('[data-color-wheel="1"]', 'hue');
      pick('[data-wheel="1"]', 'hue');
      pick('[data-act="hue"],[data-act="color_wheel"]', 'hue');
    }
    if (p.sat !== null) {
      pick('[data-slider-track="saturation"]', 'sat');
      pick('[data-act="saturation"],[data-act="sat"],[data-act="mode_rgb_sat"]', 'sat');
    }
    if (p.bri !== null) {
      pick('[data-slider-track="brightness"]', 'bri');
      pick('[data-act="brightness"],[data-act="bri"],[data-act="bri_key"],[data-act="mode_bri"]', 'bri');
    }
    if (isOn) pick('[data-act="all_on"],[data-act="on"],[data-pad-key="master_on"],[data-pad-key="btn_power"],[data-pad-key="center_on"]', 'all_on');
    if (isOff) pick('[data-act="all_off"],[data-act="off"],[data-pad-key="master_off"],[data-pad-key="btn_power"],[data-pad-key="center_off"]', 'all_off');
    if (!target) pick('[data-rotary-knob="cap"]', 'knob_center');
    if (!target) pick('.mbx-hit', 'surface');

    var isCornerOnRotary = Boolean(isRotaryHw && target && !isPushTurn && !isFreeTurn && !isShort && !isDouble && !isLong && !rotEl.contains(target) && target !== rotEl && !(target.closest && target.closest('[data-k0-surfaces="1"]')));
    var rotDir = 'cw';
    var persistG = _mbxEnsureLayer(svgEl, 'data-mbx-kin-persist');
    var transG = _mbxEnsureLayer(svgEl, 'data-mbx-kin-transient');
    while (transG.firstChild) transG.removeChild(transG.firstChild);

    // Physical RF indicator LED flash helper (hidden-until-lit red lens)
    var ledEl = svgEl.querySelector('[data-led-indicator="1"]');
    var ledHiddenRest = Boolean(ledEl && ledEl.getAttribute('data-led-hidden-rest') === '1');
    var ledRestFill = (ledEl && ledEl.getAttribute('data-led-rest-fill')) || (isK0Face || svgEl.getAttribute('data-k0-layout') === 'k0s' ? '#1f2124' : '#475569');
    var ledRestOpacity = (ledEl && ledEl.getAttribute('data-led-rest-opacity')) || '0.05';
    var _mbxFlashLed = function (col, ms) {
      if (!ledEl) return;
      var fCol = col || '#ff2a2a';
      if (st.ledT) clearTimeout(st.ledT);
      ledEl.style.transition = 'none';
      ledEl.setAttribute('data-mbx-led-flash', '1');
      ledEl.setAttribute('fill', fCol);
      ledEl.setAttribute('opacity', '1');
      ledEl.style.filter = 'drop-shadow(0 0 5px #ff1f1f) drop-shadow(0 0 10px rgba(239,68,68,0.78))';
      st.ledT = setTimeout(function () {
        ledEl.style.transition = 'opacity 180ms ease-out,filter 180ms ease-out';
        ledEl.removeAttribute('data-mbx-led-flash');
        ledEl.setAttribute('fill', ledRestFill);
        if (ledHiddenRest) ledEl.setAttribute('opacity', ledRestOpacity);
        else ledEl.removeAttribute('opacity');
        ledEl.style.filter = '';
      }, ms || 240);
    };

    var setKnobTransform = function (el, theta, scale, shadow) {
      _mbxApplyKnobDom(svgEl, el, theta, scale, shadow);
    };

    // Archetype A & B: Rotary Dial / Puck / Outer Ring
    var isCenterPress = isShort || isDouble || isLong || ((isOn || isOff || p.cmd === 'toggle') && !isK6Outer && p.zone <= 1 && effScene === 0);
    if (rotEl && !isCornerOnRotary && (isPushTurn || isFreeTurn || isCenterPress)) {
      var rc = _mbxBaseCenter(rotEl);
      var rimR = rc.b ? Math.min(rc.b.width, rc.b.height) * 0.50 + 3 : 56;
      if (st.armedZero && isCenterPress) {
        st.armedZero = false;
        st.thetaDeg = 0;
        st.userRotated = true;
        st.endStopCount = 0;
        svgEl.removeAttribute('data-mbx-zero-armed');
        svgEl.removeAttribute('data-mbx-endstop-drift');
        svgEl.setAttribute('data-mbx-calibrated-zero', '1');
        if (calKey) saveKnobCalibration(calKey, { thetaDeg: 0, degPerPct: st.degPerPct });
        if (typeof st.onCalibrated === 'function') {
          try { st.onCalibrated({ thetaDeg: 0, degPerPct: st.degPerPct, source: 'auto_press' }); } catch (_) {}
        }
        if (typeof opts.onCalibrated === 'function') {
          try { opts.onCalibrated({ thetaDeg: 0, degPerPct: st.degPerPct, source: 'auto_press' }); } catch (_) {}
        }
      }
      if (isPushTurn) {
        var kp = p.kelvinPct !== null ? p.kelvinPct : 50;
        var dK = 0;
        if (p.cmd === 'temperature_up') dK = 5;
        else if (p.cmd === 'temperature_down') dK = -5;
        else if (st.lastKelv !== null) dK = kp - st.lastKelv;
        else dK = (kp - 50) * 0.5;
        var prevK = st.lastKelv;
        st.lastKelv = kp;
        st.lastVal = kp;
        if (prevK !== null && dK === 0) {
          if (kp === 0 || kp === 100) {
            var nowK = Date.now();
            var sigK = 'k:' + kp + ':' + (p.eventId || '');
            if (sigK !== st.lastEndStopSig && (nowK - st.lastEndStopTs > 180 || p.eventId > 0)) {
              st.endStopCount++;
              st.lastEndStopSig = sigK;
              st.lastEndStopTs = nowK;
              if (st.endStopCount >= 3) {
                svgEl.setAttribute('data-mbx-endstop-drift', '1');
                if (typeof opts.onEndStopDrift === 'function') {
                  try { opts.onEndStopDrift({ value: kp, count: st.endStopCount, kind: 'kelvin' }); } catch (_) {}
                }
              }
            }
          }
          setKnobTransform(rotEl, st.thetaDeg, 0.92, true);
          _mbxFlashLed('#ff2a2a', 240);
          if (st.pushT) clearTimeout(st.pushT);
          st.pushT = setTimeout(function () { setKnobTransform(rotEl, st.thetaDeg, 1, false); svgEl.removeAttribute('data-mbx-push-turn'); }, 700);
        } else {
          st.endStopCount = 0;
          svgEl.removeAttribute('data-mbx-endstop-drift');
          st.thetaDeg += dK * st.degPerPct;
          st.userRotated = true;
          rotDir = dK >= 0 ? 'cw' : 'ccw';
          setKnobTransform(rotEl, st.thetaDeg, 0.92, true);
          svgEl.setAttribute('data-mbx-push-turn', '1');
          svgEl.setAttribute('data-mbx-kin-mode', 'push_turn');
          svgEl.setAttribute('data-mbx-kin-dir', rotDir);
          var arcColP = rotDir === 'cw' ? '#38bdf8' : '#f59e0b';
          var arcP = document.createElementNS(ns, 'path');
          arcP.setAttribute('d', _mbxArcPath(rc.cx, rc.cy, rimR, rotDir === 'cw' ? -30 : 30, rotDir === 'cw' ? 65 : -65));
          arcP.setAttribute('fill', 'none'); arcP.setAttribute('stroke', arcColP); arcP.setAttribute('stroke-width', '3.2'); arcP.setAttribute('stroke-linecap', 'round');
          arcP.setAttribute('data-mbx-kin-arc', '1');
          transG.appendChild(arcP);
          var badge = document.createElementNS(ns, 'text');
          badge.setAttribute('x', rc.cx.toFixed(1)); badge.setAttribute('y', String(Math.max(12, rc.cy - rimR - 4).toFixed(1)));
          badge.setAttribute('text-anchor', 'middle'); badge.setAttribute('fill', arcColP); badge.setAttribute('font-size', '7.2'); badge.setAttribute('font-weight', '900');
          badge.setAttribute('data-mbx-kin-badge', 'push_turn');
          badge.textContent = (rotDir === 'cw' ? '⬇↻ ' : '⬇↺ ') + 'PUSH+TURN';
          transG.appendChild(badge);
          _mbxFlashLed('#ff2a2a', 240);
          if (st.pushT) clearTimeout(st.pushT);
          st.pushT = setTimeout(function () {
            setKnobTransform(rotEl, st.thetaDeg, 1, false);
            svgEl.removeAttribute('data-mbx-push-turn');
          }, 900);
        }
      } else if (isFreeTurn) {
        var bp = isK0CctTurn ? p.kelvinPct : (p.bri !== null ? p.bri : (p.kelvinPct !== null ? p.kelvinPct : (p.sat !== null ? p.sat : null)));
        var dB = 0;
        var prevB = isK0CctTurn ? st.lastKelv : st.lastBri;
        var hasSeq = (p.rfSeq !== null);
        var isRailHit = false;
        var deltaDeg = 0;
        if (p.hue !== null && isK6Outer) {
          dB = st.lastHue !== null ? ((p.hue - st.lastHue + 540) % 360 - 180) / 3 : 12;
          st.lastHue = p.hue;
          deltaDeg = dB * st.degPerPct;
        } else if (p.cmd === 'brightness_up' || p.cmd === 'temperature_up') {
          dB = 5;
          deltaDeg = hasSeq ? (seqSteps * st.degPerStep) : (dB * st.degPerPct);
        } else if (p.cmd === 'brightness_down' || p.cmd === 'temperature_down') {
          dB = -5;
          deltaDeg = hasSeq ? (-seqSteps * st.degPerStep) : (dB * st.degPerPct);
        } else if (bp !== null) {
          var dtMs = hasEvTs ? calcTsGap(st.lastTurnEvTs, p.ts) : (st.lastTurnTs ? Math.max(1, hwTs - st.lastTurnTs) : 9999);
          if (hasEvTs) st.lastTurnEvTs = p.ts;
          else st.lastTurnTs = hwTs;
          if (dtMs > 15000) {
            st.lastMidValSteps = 1;
          }
          var pendKey = isK0CctTurn ? 'pendingKelvDelta' : 'pendingBriDelta';
          if (prevB === null) {
            dB = (bp >= 50) ? 5 : -5;
            deltaDeg = hasSeq
              ? ((bp >= 99) ? seqSteps : ((bp <= 1) ? -seqSteps : (bp >= 50 ? 1 : -1))) * st.degPerStep
              : (dB * st.degPerPct);
            st[pendKey] = (bp > 1 && bp < 99) ? deltaDeg : 0;
          } else if (bp === prevB) {
            st[pendKey] = 0;
            if (hasSeq && (bp >= 99 || bp <= 1)) {
              var rDir = bp >= 99 ? 1 : -1;
              st.lastTurnDir = rDir;
              st.lastMidValSteps = 1;
              dB = rDir * 5;
              deltaDeg = rDir * seqSteps * st.degPerStep;
              isRailHit = true;
            } else {
              dB = 0;
              deltaDeg = 0;
            }
          } else {
            dB = bp - prevB;
            if (st[pendKey]) {
              if ((dB > 0) !== (st[pendKey] > 0)) st.thetaDeg -= 2 * st[pendKey];
              st[pendKey] = 0;
            }
            var dirS = dB > 0 ? 1 : -1;
            st.lastTurnDir = dirS;
            var valSteps = Math.max(1, Math.round(Math.abs(dB) / 5));
            if (((bp === 100 && prevB > 90 && prevB < 100) || (bp === 0 && prevB > 0 && prevB < 10)) && dtMs >= 50 && dtMs <= 125 && st.lastMidValSteps >= 2) {
              valSteps = Math.max(valSteps, 2);
            }
            st.lastMidValSteps = (prevB >= 5 && prevB <= 95 && bp >= 5 && bp <= 95) ? valSteps : 1;
            var detents = hasSeq ? Math.max(seqSteps, valSteps) : valSteps;
            deltaDeg = dirS * detents * st.degPerStep;
          }
          if (isK0CctTurn) st.lastKelv = bp;
          else if (p.bri !== null) st.lastBri = p.bri;
          st.lastVal = bp;
        } else {
          dB = 5;
          deltaDeg = seqSteps * st.degPerStep;
        }
        if (st.calActive) {
          st.calClicks += seqSteps;
          if (bp !== null) st.calLastVal = bp;
          var progInfo = { calActive: true, calClicks: st.calClicks, startVal: st.calStartVal, lastVal: st.calLastVal, thetaDeg: st.thetaDeg, degPerStep: st.degPerStep, degPerPct: st.degPerPct };
          if (typeof opts.onCalProgress === 'function') { try { opts.onCalProgress(progInfo); } catch (_) {} }
          if (typeof st.onCalProgress === 'function') { try { st.onCalProgress(progInfo); } catch (_) {} }
        }
        if (!hasSeq && prevB !== null && bp !== null && dB === 0) {
          if (bp === 0 || bp === 100) {
            var nowB = Date.now();
            var sigB = (isK0CctTurn ? 'k:' : 'b:') + bp + ':' + (p.eventId || '');
            if (sigB !== st.lastEndStopSig && (nowB - st.lastEndStopTs > 180 || p.eventId > 0)) {
              st.endStopCount++;
              st.lastEndStopSig = sigB;
              st.lastEndStopTs = nowB;
              if (st.endStopCount >= 3) {
                svgEl.setAttribute('data-mbx-endstop-drift', '1');
                if (typeof opts.onEndStopDrift === 'function') {
                  try { opts.onEndStopDrift({ value: bp, count: st.endStopCount, kind: isK0CctTurn ? 'kelvin' : 'brightness' }); } catch (_) {}
                }
              }
            }
          }
          _mbxFlashLed('#ff2a2a', 240);
        } else {
          if (!isRailHit) { st.endStopCount = 0; svgEl.removeAttribute('data-mbx-endstop-drift'); }
          st.thetaDeg += deltaDeg;
          st.userRotated = true;
          rotDir = deltaDeg >= 0 ? 'cw' : 'ccw';
          setKnobTransform(rotEl, st.thetaDeg, 1, false);
          svgEl.removeAttribute('data-mbx-push-turn');
          svgEl.setAttribute('data-mbx-kin-mode', isK0CctTurn ? 'cct_turn' : 'turn');
          svgEl.setAttribute('data-mbx-kin-dir', rotDir);
          var arcColF = isK0CctTurn ? (rotDir === 'cw' ? '#38bdf8' : '#f59e0b') : (rotDir === 'cw' ? '#0ea5e9' : '#fbbf24');
          var arcF = document.createElementNS(ns, 'path');
          arcF.setAttribute('d', _mbxArcPath(rc.cx, rc.cy, rimR, rotDir === 'cw' ? -25 : 25, rotDir === 'cw' ? 58 : -58));
          arcF.setAttribute('fill', 'none'); arcF.setAttribute('stroke', arcColF); arcF.setAttribute('stroke-width', '2.6'); arcF.setAttribute('stroke-linecap', 'round');
          arcF.setAttribute('data-mbx-kin-arc', '1');
          transG.appendChild(arcF);
          var dirTxt = document.createElementNS(ns, 'text');
          dirTxt.setAttribute('x', (rc.cx + (rotDir === 'cw' ? rimR * 0.88 : -rimR * 0.88)).toFixed(1)); dirTxt.setAttribute('y', (rc.cy - rimR * 0.66).toFixed(1));
          dirTxt.setAttribute('text-anchor', 'middle'); dirTxt.setAttribute('fill', arcColF); dirTxt.setAttribute('font-size', '9.5'); dirTxt.setAttribute('font-weight', '900');
          dirTxt.textContent = rotDir === 'cw' ? '↻' : '↺';
          transG.appendChild(dirTxt);
          _mbxFlashLed('#ff2a2a', 240);
        }
      } else if (isDouble) {
        setKnobTransform(rotEl, st.thetaDeg, 0.91, true);
        _mbxFlashLed('#ff2a2a', 120);
        if (st.pressT) clearTimeout(st.pressT);
        setTimeout(function () { setKnobTransform(rotEl, st.thetaDeg, 1, false); }, 110);
        setTimeout(function () { setKnobTransform(rotEl, st.thetaDeg, 0.91, true); _mbxFlashLed('#ff2a2a', 140); }, 190);
        st.pressT = setTimeout(function () { setKnobTransform(rotEl, st.thetaDeg, 1, false); }, 360);
      } else if (isLong) {
        setKnobTransform(rotEl, st.thetaDeg, 0.90, true);
        var hArc = document.createElementNS(ns, 'path');
        hArc.setAttribute('d', _mbxArcPath(rc.cx, rc.cy, rimR, 0, 300));
        hArc.setAttribute('fill', 'none'); hArc.setAttribute('stroke', '#f59e0b'); hArc.setAttribute('stroke-width', '3'); hArc.setAttribute('stroke-linecap', 'round');
        hArc.setAttribute('data-mbx-kin-hold-arc', '1');
        transG.appendChild(hArc);
        _mbxFlashLed('#ff2a2a', 750);
        if (st.pressT) clearTimeout(st.pressT);
        st.pressT = setTimeout(function () { setKnobTransform(rotEl, st.thetaDeg, 1, false); }, 750);
      } else {
        setKnobTransform(rotEl, st.thetaDeg, 0.91, true);
        _mbxFlashLed('#ff2a2a', 240);
        if (st.pressT) clearTimeout(st.pressT);
        st.pressT = setTimeout(function () { setKnobTransform(rotEl, st.thetaDeg, 1, false); }, 180);
      }
      if (isK6Outer) {
        var face = svgEl.querySelector('[data-rotary-face="stationary"]');
        if (face) face.style.transform = 'rotate(0deg)';
        var halo = svgEl.querySelector('[data-status-led-bar="1"], [data-k6-halo="1"]');
        if (halo) {
          var hCol = p.hue !== null ? ('hsl(' + p.hue + ',100%,50%)') : (p.kelvin !== null ? (p.kelvin >= 4500 ? '#bae6fd' : '#fdba74') : '#ff8c1a');
          halo.setAttribute('stroke', hCol);
          halo.setAttribute('data-mbx-halo-color', hCol);
        }
      }
    }

    // Update K5/K6 LED readout + FUT100 7-segment LCD
    if (typeof mlrsSyncK6DigitalDisplay === 'function' && (svgEl.querySelector('[data-k6-digits="1"]') || svgEl.querySelector('[data-k6-digital-screen="1"]'))) {
      if (isOff) mlrsSyncK6DigitalDisplay(svgEl, { on: false });
      else if (p.scene > 0) mlrsSyncK6DigitalDisplay(svgEl, { on: true, mode: 'scene', value: p.scene });
      else if (p.kelvin !== null) mlrsSyncK6DigitalDisplay(svgEl, { on: true, mode: 'cct', kelvin: p.kelvin });
      else if (p.bri !== null) mlrsSyncK6DigitalDisplay(svgEl, { on: true, mode: 'bri', bri: p.bri });
      else if (p.hue !== null) mlrsSyncK6DigitalDisplay(svgEl, { on: true, mode: 'hue', value: p.hue });
      else if (p.zone > 0) mlrsSyncK6DigitalDisplay(svgEl, { on: true, mode: 'zone', value: p.zone });
    }
    var seg7 = svgEl.querySelector('[data-seven-seg="1"]');
    if (seg7) {
      if (isOff) seg7.textContent = 'OFF';
      else if (p.scene > 0) seg7.textContent = 'S' + p.scene;
      else if (p.mode !== null && p.mode !== '') seg7.textContent = 'M' + p.mode;
      else if (p.bri !== null) seg7.textContent = 'b' + p.bri;
      else if (p.zone > 0) seg7.textContent = 'Z' + p.zone;
    }

    // Archetype C: Persistent Capacitive Touch Slider Thumb + Lit Fill (supports segmented bar union bboxes on B5/Y1..Y3)
    var sliderKind = (!isRotaryHw || isK6Outer) ? (p.bri !== null ? 'brightness' : (p.kelvinPct !== null ? 'kelvin' : (p.sat !== null ? 'saturation' : ''))) : '';
    if (!isRotaryHw && sliderKind && target) {
      var sb = null;
      try { sb = target.getBBox(); } catch (_) {}
      // Merge sibling tick rects (e.g. B5 11-bar stack, Y1..Y3 22-bar stack) into one continuous bar bbox
      if (sb && sb.height < 8 && sb.width <= 26) {
        var actName = target.getAttribute('data-act') || sliderKind;
        var zAttr = target.getAttribute('data-zone');
        var siblings = svgEl.querySelectorAll('[data-act="' + actName + '"]');
        var minX = sb.x, minY = sb.y, maxX = sb.x + sb.width, maxY = sb.y + sb.height;
        for (var si = 0; si < siblings.length; si++) {
          var se = siblings[si];
          if (zAttr && se.getAttribute('data-zone') !== zAttr) continue;
          try {
            var sbb = se.getBBox();
            if (sbb.width > 0 && Math.abs(sbb.x - sb.x) < 12) {
              minX = Math.min(minX, sbb.x); minY = Math.min(minY, sbb.y);
              maxX = Math.max(maxX, sbb.x + sbb.width); maxY = Math.max(maxY, sbb.y + sbb.height);
            }
          } catch (_) {}
        }
        sb = { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
      }
      var hasExplicit = target.hasAttribute('data-track-x1');
      var x1, y1, x2, y2;
      if (hasExplicit) {
        x1 = Number(target.getAttribute('data-track-x1')); y1 = Number(target.getAttribute('data-track-y1'));
        x2 = Number(target.getAttribute('data-track-x2')); y2 = Number(target.getAttribute('data-track-y2'));
      } else if (sb && sb.width > 0 && sb.height > 0) {
        var barLen = Math.max(sb.width, sb.height);
        var pad = Math.min(3, barLen * 0.05);
        if (sb.width >= sb.height) { x1 = sb.x + pad; x2 = sb.x + sb.width - pad; y1 = y2 = sb.y + sb.height / 2; }
        else { x1 = x2 = sb.x + sb.width / 2; y1 = sb.y + sb.height - pad; y2 = sb.y + pad; }
      }
      if (x1 !== undefined && !isNaN(x1)) {
        var pct = sliderKind === 'brightness' ? p.bri : (sliderKind === 'kelvin' ? p.kelvinPct : p.sat);
        var frac = Math.max(0, Math.min(1, pct / 100));
        var tx = x1 + (x2 - x1) * frac, ty = y1 + (y2 - y1) * frac;
        var fillCol = sliderKind === 'kelvin' ? (pct >= 50 ? '#7dd3fc' : '#fbbf24') : (sliderKind === 'saturation' ? ('hsl(' + (st.lastHue !== null ? st.lastHue : 330) + ',' + Math.max(15, pct) + '%,55%)') : '#fde047');
        var oldFill = persistG.querySelector('[data-mbx-slider-fill="' + sliderKind + '"]');
        if (oldFill) oldFill.remove();
        var oldTh = persistG.querySelector('[data-mbx-slider-thumb="' + sliderKind + '"]');
        if (oldTh) oldTh.remove();
        var fLine = document.createElementNS(ns, 'line');
        fLine.setAttribute('x1', x1.toFixed(1)); fLine.setAttribute('y1', y1.toFixed(1));
        fLine.setAttribute('x2', tx.toFixed(1)); fLine.setAttribute('y2', ty.toFixed(1));
        fLine.setAttribute('stroke', fillCol); fLine.setAttribute('stroke-width', '3.6'); fLine.setAttribute('stroke-linecap', 'round'); fLine.setAttribute('opacity', '0.88');
        fLine.setAttribute('data-mbx-slider-fill', sliderKind);
        persistG.appendChild(fLine);
        var th = document.createElementNS(ns, 'circle');
        th.setAttribute('cx', tx.toFixed(1)); th.setAttribute('cy', ty.toFixed(1)); th.setAttribute('r', '5.2');
        th.setAttribute('fill', fillCol); th.setAttribute('stroke', '#ffffff'); th.setAttribute('stroke-width', '2');
        th.setAttribute('style', 'filter:drop-shadow(0 1px 2px rgba(15,23,42,0.55));');
        th.setAttribute('data-mbx-slider-thumb', sliderKind);
        th.setAttribute('data-thumb-x', tx.toFixed(1)); th.setAttribute('data-thumb-y', ty.toFixed(1)); th.setAttribute('data-thumb-pct', String(pct));
        persistG.appendChild(th);
        _mbxFlashLed('#ff2a2a', 240);
      }
    }

    // Archetype D: Persistent Color Wheel Touch Loupe Puck (also handles linear RGB bars on FUT100/Y3)
    if (p.hue !== null && target && !isRotaryHw) {
      st.lastHue = p.hue;
      var wb = null;
      try { wb = target.getBBox(); } catch (_) {}
      if (wb && wb.height < 6 && wb.width <= 26) {
        var hsib = svgEl.querySelectorAll('[data-act="hue"]');
        var hminX = wb.x, hminY = wb.y, hmaxX = wb.x + wb.width, hmaxY = wb.y + wb.height;
        for (var hi = 0; hi < hsib.length; hi++) {
          try {
            var hbb = hsib[hi].getBBox();
            if (hbb.width > 0 && Math.abs(hbb.x - wb.x) < 12) {
              hminX = Math.min(hminX, hbb.x); hminY = Math.min(hminY, hbb.y);
              hmaxX = Math.max(hmaxX, hbb.x + hbb.width); hmaxY = Math.max(hmaxY, hbb.y + hbb.height);
            }
          } catch (_) {}
        }
        wb = { x: hminX, y: hminY, width: hmaxX - hminX, height: hmaxY - hminY };
      } else if (wb && wb.width <= 20 && wb.height <= 20) {
        // Merge discrete hue dot rings (e.g. FUT095 8-dot circle) into one full wheel bbox
        var hsibD = svgEl.querySelectorAll('[data-act="hue"]');
        if (hsibD.length >= 4) {
          var dminX = wb.x, dminY = wb.y, dmaxX = wb.x + wb.width, dmaxY = wb.y + wb.height;
          for (var di = 0; di < hsibD.length; di++) {
            try {
              var dbb = hsibD[di].getBBox();
              if (dbb.width > 0) {
                dminX = Math.min(dminX, dbb.x); dminY = Math.min(dminY, dbb.y);
                dmaxX = Math.max(dmaxX, dbb.x + dbb.width); dmaxY = Math.max(dmaxY, dbb.y + dbb.height);
              }
            } catch (_) {}
          }
          wb = { x: dminX, y: dminY, width: dmaxX - dminX, height: dmaxY - dminY };
        }
      }
      var isLinearRgb = wb && !target.hasAttribute('data-wheel-cx') && (wb.width > wb.height * 2.2 || wb.height > wb.width * 2.2);
      var lx, ly;
      if (isLinearRgb) {
        var hFrac = Math.max(0, Math.min(1, p.hue / 359));
        if (wb.width >= wb.height) { lx = wb.x + 3 + hFrac * Math.max(1, wb.width - 6); ly = wb.y + wb.height / 2; }
        else { lx = wb.x + wb.width / 2; ly = wb.y + 3 + hFrac * Math.max(1, wb.height - 6); }
      } else {
        var wcx, wcy, wr;
        var aOff = Number(target.getAttribute('data-wheel-angle-offset') || 232);
        var wDir = Number(target.getAttribute('data-wheel-dir') || -1);
        if (target.hasAttribute('data-wheel-cx')) {
          wcx = Number(target.getAttribute('data-wheel-cx')); wcy = Number(target.getAttribute('data-wheel-cy')); wr = Number(target.getAttribute('data-wheel-r'));
        } else if (wb && wb.width > 0 && wb.height > 0) {
          wcx = wb.x + wb.width / 2; wcy = wb.y + wb.height / 2; wr = Math.min(wb.width, wb.height) * 0.40;
        }
        if (wcx !== undefined && wr > 0) {
          var rad = (((aOff + wDir * p.hue) - 90) * Math.PI) / 180;
          lx = wcx + Math.cos(rad) * wr; ly = wcy + Math.sin(rad) * wr;
        }
      }
      if (lx !== undefined && !isNaN(lx)) {
        var hsl = 'hsl(' + p.hue + ', 100%, 50%)';
        var oldLp = persistG.querySelector('[data-mbx-wheel-loupe="1"]');
        if (oldLp) oldLp.remove();
        var lp = document.createElementNS(ns, 'circle');
        lp.setAttribute('cx', lx.toFixed(1)); lp.setAttribute('cy', ly.toFixed(1)); lp.setAttribute('r', '5.8');
        lp.setAttribute('fill', hsl); lp.setAttribute('stroke', '#ffffff'); lp.setAttribute('stroke-width', '2.1');
        lp.setAttribute('style', 'filter:drop-shadow(0 1px 2.5px rgba(15,23,42,0.65));');
        lp.setAttribute('data-mbx-wheel-loupe', '1');
        lp.setAttribute('data-loupe-x', lx.toFixed(1)); lp.setAttribute('data-loupe-y', ly.toFixed(1)); lp.setAttribute('data-loupe-hue', String(p.hue));
        persistG.appendChild(lp);
        _mbxFlashLed('#ff2a2a', 240);
      }
    }

    // Archetype E: Contour-Exact 3D Mechanical Depression on Discrete Button / Rocker / K0S Quadrant
    var isDiscreteBtn = (!sliderKind && p.hue === null && !isPushTurn && !isFreeTurn && !isShort && !isDouble && !isLong && (!isRotaryHw || isCornerOnRotary || isK6Outer));
    if (isDiscreteBtn && target && target !== rotEl) {
      var cornerRestCol = (svgEl.getAttribute('data-k0-variant') === 'white' || /^K0S?-W$/i.test(String(opts.modelId || ''))) ? '#334155' : '#aeb4bc';
      if (st.btnEl && st.btnEl !== target) {
        st.btnEl.removeAttribute('data-mbx-btn-pressed');
        st.btnEl.style.transform = '';
        st.btnEl.style.filter = '';
        var prevBrk = st.btnEl.querySelector('[data-corner-bracket]');
        var prevNum = st.btnEl.querySelector('[data-corner-num]');
        if (prevBrk && st.btnEl.getAttribute('data-quadrant-active') !== '1') prevBrk.setAttribute('stroke', cornerRestCol);
        if (prevNum && st.btnEl.getAttribute('data-quadrant-active') !== '1') prevNum.setAttribute('fill', cornerRestCol);
      }
      var bc = _mbxBaseCenter(target);
      target.style.transformOrigin = bc.cx.toFixed(1) + 'px ' + bc.cy.toFixed(1) + 'px';
      target.style.transition = 'transform 95ms ease-out, filter 95ms ease-out';
      target.style.transform = 'translateY(1.4px) scale(0.95)';
      target.style.filter = isCornerOnRotary ? 'brightness(1.22)' : 'brightness(0.84) drop-shadow(0 0 1.4px rgba(15,23,42,0.48))';
      target.setAttribute('data-mbx-btn-pressed', '1');
      var brkEl = target.querySelector('[data-corner-bracket]');
      var numEl = target.querySelector('[data-corner-num]');
      if (brkEl) brkEl.setAttribute('stroke', '#ffffff');
      if (numEl) numEl.setAttribute('fill', '#ffffff');
      st.btnEl = target;
      _mbxFlashLed('#ff2a2a', p.longPress ? 550 : 240);
      if (st.btnT) clearTimeout(st.btnT);
      st.btnT = setTimeout(function () {
        if (st.btnEl === target) {
          target.removeAttribute('data-mbx-btn-pressed');
          target.style.transform = '';
          target.style.filter = '';
          if (brkEl && target.getAttribute('data-quadrant-active') !== '1') brkEl.setAttribute('stroke', cornerRestCol);
          if (numEl && target.getAttribute('data-quadrant-active') !== '1') numEl.setAttribute('fill', cornerRestCol);
          st.btnEl = null;
        }
      }, Number(opts.pressMs || 360));
    }

    // Clear brief transient arcs/badges after holdMs
    if (transG.firstChild) {
      if (st.trT) clearTimeout(st.trT);
      st.trT = setTimeout(function () {
        while (transG.firstChild) transG.removeChild(transG.firstChild);
      }, Number(opts.holdMs || 1400));
    }

    var humanText = describeRfPacketHuman(packet, opts.lang, { modelId: opts.modelId || '', isRotary: isRotaryHw && !isCornerOnRotary, dir: rotDir });
    svgEl.setAttribute('data-mbx-live-active-surface', targetKey || 'surface');
    svgEl.setAttribute('data-mbx-live-seq', String(p.eventId || Date.now()));
    var contVal = p.hue !== null ? p.hue : (p.kelvin !== null ? p.kelvin : (p.sat !== null ? p.sat : (p.bri !== null ? p.bri : null)));
    if (contVal !== null) svgEl.setAttribute('data-mbx-live-value', String(contVal));
    return { matched: Boolean(target), targetKey: targetKey, humanText: humanText, zone: p.zone, scene: effScene, longPress: p.longPress, activeSurface: targetKey || 'surface', thetaDeg: st.thetaDeg, degPerPct: st.degPerPct, degPerStep: st.degPerStep, calClicks: st.calClicks, calActive: st.calActive, dir: rotDir };
  }

  function getModelMirrorSurfaces(modelId) {
    var m = getModel(modelId);
    if (!m) return [];
    if (m.layout === 'k0' && !m.zonesMode) {
      return [
        { id: 'scene_1', label: 'Scene 1 (Top-Left)', kind: 'button', sampleEvent: { command: 'scene', scene_id: 1, group_id: 1, raw_cmd: 9, raw_arg: 0 } },
        { id: 'scene_2', label: 'Scene 2 (Top-Right)', kind: 'button', sampleEvent: { command: 'scene', scene_id: 2, group_id: 1, raw_cmd: 9, raw_arg: 1 } },
        { id: 'scene_3', label: 'Scene 3 (Bottom-Left)', kind: 'button', sampleEvent: { command: 'scene', scene_id: 3, group_id: 1, raw_cmd: 9, raw_arg: 2 } },
        { id: 'scene_4', label: 'Scene 4 (Bottom-Right)', kind: 'button', sampleEvent: { command: 'scene', scene_id: 4, group_id: 1, raw_cmd: 9, raw_arg: 3 } },
        { id: 'rotary_turn_free', label: 'Rotate Knob (Brightness)', kind: 'rotary', sampleEvent: { command: 'brightness', brightness: 68, group_id: 1 } },
        { id: 'rotary_turn_pushed', label: 'Hold Center 3s (LED Blinks) -> Rotate (Color Temp)', kind: 'rotary', sampleEvent: { command: 'kelvin', kelvin: 4800, group_id: 1 } },
        { id: 'rotary_push_1x', label: 'Center Knob Press (ON / OFF)', kind: 'button', sampleEvent: { command: 'rotary_push_1x', gesture: 'short', state: 'ON', group_id: 1 } },
        { id: 'rotary_hold', label: 'Center Knob Hold while OFF (Night Light)', kind: 'button', sampleEvent: { command: 'rotary_hold', gesture: 'long', group_id: 1 } }
      ];
    }
    if (m.layout === 'k1') {
      return [
        { id: 'rotary_turn_free', label: 'Rotate Knob (Brightness)', kind: 'rotary', sampleEvent: { command: 'brightness', brightness: 68, group_id: 1 } },
        { id: 'rotary_turn_pushed', label: 'Hold 3s while ON -> Rotate (Color Temp)', kind: 'rotary', sampleEvent: { command: 'kelvin', kelvin: 4800, group_id: 1 } },
        { id: 'rotary_push_1x', label: 'Center Knob Press (ON / OFF)', kind: 'button', sampleEvent: { command: 'rotary_push_1x', gesture: 'short', state: 'ON', group_id: 1 } },
        { id: 'rotary_hold', label: 'Hold 3s while OFF (Night Light)', kind: 'button', sampleEvent: { command: 'rotary_hold', gesture: 'long', group_id: 1 } }
      ];
    }
    var svg = '';
    try { svg = renderStudioSvg(m.id, { size: 'full', facia: null }); } catch (_) { return []; }
    var out = [];
    var seen = {};
    var add = function (id, label, kind, sampleEvent) {
      if (!id || seen[id]) return;
      seen[id] = 1;
      out.push({ id: id, label: label, kind: kind, sampleEvent: sampleEvent });
    };
    var tagRe = /<[^>]*\bclass="[^"]*\bmbx-hit\b[^"]*"[^>]*>/g;
    var match;
    while ((match = tagRe.exec(svg)) !== null) {
      var tag = match[0];
      var actM = tag.match(/data-act="([^"]+)"/);
      var zM = tag.match(/data-zone="(\d+)"/);
      var scM = tag.match(/data-scene="(\d+)"/);
      var pkM = tag.match(/data-pad-key="([^"]+)"/);
      var act = actM ? actM[1] : '';
      var z = zM ? Number(zM[1]) : 0;
      var sc = scM ? Number(scM[1]) : 0;
      var pk = pkM ? pkM[1] : '';
      if (!act && !pk) continue;
      if (sc > 0) {
        add('scene_' + sc, 'Scene ' + sc, 'button', { command: 'scene_' + sc, scene: sc, group_id: 1 });
      } else if (act === 'zone_on' && z >= 0) {
        add('z' + z + '_on', (z === 0 ? 'All ON' : 'Zone ' + z + ' ON'), 'button', { command: z === 0 ? 'all_on' : 'zone_on', state: 'ON', group_id: z });
      } else if (act === 'zone_off' && z >= 0) {
        add('z' + z + '_off', (z === 0 ? 'All OFF' : 'Zone ' + z + ' OFF'), 'button', { command: z === 0 ? 'all_off' : 'zone_off', state: 'OFF', group_id: z });
      } else if (act === 'zone' && z >= 0) {
        add('zone_' + z, (z === 0 ? 'All Zones' : 'Zone ' + z), 'button', { command: 'on', state: 'ON', group_id: z });
      } else if (act === 'hue') {
        add('hue', 'Color Wheel', 'wheel', { command: 'hue', hue: 210, group_id: 1 });
      } else if (act === 'kelvin' || act === 'color_temp') {
        add('kelvin', 'CCT Slider', 'slider', { command: 'kelvin', kelvin: 4500, group_id: 1 });
      } else if (act === 'saturation') {
        add('sat', 'Saturation Slider', 'slider', { command: 'saturation', saturation: 72, group_id: 1 });
      } else if (act === 'brightness') {
        add('bri', 'Brightness Slider', 'slider', { command: 'brightness', brightness: 65, group_id: 1 });
      } else if (act === 'rotary_ring' || act === 'knob_center') {
        add(pk || act, act === 'rotary_ring' ? 'Rotary Ring' : 'Center Knob', 'rotary', { command: 'brightness', brightness: 62, group_id: 1 });
      } else {
        var ev = { command: act, group_id: z || 1 };
        if (act === 'on' || act === 'all_on') ev.state = 'ON';
        else if (act === 'off' || act === 'all_off') ev.state = 'OFF';
        add(pk || act, act.replace(/_/g, ' '), 'button', ev);
      }
    }
    return out;
  }

  function formatEventPill(ev, lang, ctx) {
    var zh = String(lang || '').toLowerCase().startsWith('zh');
    var p = _mbxNormalizeRfPkt(ev);
    var desc = describeRfPacketHuman(ev, lang, ctx);
    var parts = [zh ? '实时射频' : 'Live RF'];
    if (p.hex) parts.push(p.hex);
    parts.push(desc);
    if (p.eventId > 0) parts.push('seq ' + p.eventId);
    parts.push(zh ? '刚刚' : 'just now');
    return '🟢 ' + parts.join(' · ');
  }

  function attachLiveMirror(cfg) {
    cfg = cfg || {};
    var alive = true;
    var lastId = -1;
    var timer = null;
    var filterHex = cfg.filterHex ? String(cfg.filterHex).toUpperCase().replace(/^0X/, '0x') : '';
    var pollMs = Math.max(150, Number(cfg.pollMs || 200));
    var handleList = function (data) {
      if (!alive || !data) return;
      var latest = Number(data.latest_event_id || 0);
      if (lastId < 0) {
        lastId = latest;
        return;
      }
      var list = Array.isArray(data.events) ? data.events.slice().sort(function (a, b) { return Number(a.event_id || a.seq || 0) - Number(b.event_id || b.seq || 0); }) : [];
      for (var i = 0; i < list.length; i++) {
        var ev = list[i];
        var eid = Number(ev.event_id || ev.seq || 0);
        if (eid <= lastId) continue;
        lastId = eid;
        var evHex = String(ev.hex_id || '').toUpperCase().replace(/^0X/, '0x');
        if (filterHex && evHex && evHex !== filterHex) continue;
        var sv = typeof cfg.getSvgEl === 'function' ? cfg.getSvgEl() : (cfg.container && cfg.container.querySelector ? cfg.container.querySelector('svg') : null);
        var res = applyLiveRfPacketToSvg(sv, ev, {
          modelId: cfg.modelId,
          remoteKey: cfg.remoteKey || (filterHex ? ('rf:' + filterHex) : ''),
          lang: cfg.lang,
          holdMs: cfg.holdMs || 1400,
          onCalibrated: cfg.onCalibrated,
          onCalProgress: cfg.onCalProgress,
          onEndStopDrift: cfg.onEndStopDrift
        });
        var pill = formatEventPill(ev, cfg.lang, { modelId: cfg.modelId, dir: res.dir });
        if (typeof cfg.onEvent === 'function') cfg.onEvent(ev, res, pill);
      }
      if (!data.has_more && latest > lastId) lastId = latest;
    };
    var tick = function () {
      if (!alive) return;
      if (cfg.container && cfg.container.isConnected === false) { stop(); return; }
      if (typeof document !== 'undefined' && document.hidden) return;
      var sinceArg = lastId < 0 ? 0 : lastId;
      if (typeof cfg.pollFn === 'function') {
        Promise.resolve(cfg.pollFn(sinceArg)).then(handleList).catch(function () {});
      } else if (cfg.pollUrl && typeof fetch === 'function') {
        var sep = cfg.pollUrl.indexOf('?') >= 0 ? '&' : '?';
        fetch(cfg.pollUrl + sep + 'since=' + sinceArg, { cache: 'no-store' })
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(handleList)
          .catch(function () {});
      }
    };
    var stop = function () {
      alive = false;
      if (timer) { clearInterval(timer); timer = null; }
    };
    tick();
    timer = setInterval(tick, pollMs);
    return { stop: stop, destroy: stop, inject: function (ev) { var sv = typeof cfg.getSvgEl === 'function' ? cfg.getSvgEl() : null; var res = applyLiveRfPacketToSvg(sv, ev, { lang: cfg.lang }); var pill = formatEventPill(ev, cfg.lang); if (typeof cfg.onEvent === 'function') cfg.onEvent(ev, res, pill); return res; } };
  }

  function mountKnobCalibrationBar(cfg) {
    cfg = cfg || {};
    var host = cfg.container;
    var modelId = String(cfg.modelId || '');
    if (!host || !isRotaryModel(modelId)) {
      if (host) host.innerHTML = '';
      return { update: function () {}, showEndStopDrift: function () {}, destroy: function () {} };
    }
    var zh = String(cfg.lang || '').toLowerCase().startsWith('zh');
    var getSvg = function () { return typeof cfg.getSvgEl === 'function' ? cfg.getSvgEl() : null; };
    var getKey = function () { return String(cfg.remoteKey || ('model:' + modelId.toUpperCase())); };
    var savedInit = getKnobCalibration(getKey(), modelId);
    var dragCleanup = null;
    var flashT = null;
    var scope = (host.closest && host.closest('[role="dialog"], [data-live-physical-mirror-modal], [data-w47b-sniff-modal], .mlrs-live-fp-card')) || host.parentElement;
    if (scope && typeof scope.querySelectorAll === 'function') {
      scope.querySelectorAll('[data-knob-cal-bar="1"]').forEach(function (dup) {
        if (dup.parentElement && dup.parentElement !== host) dup.parentElement.innerHTML = '';
      });
    }
    if (typeof document !== 'undefined' && !document.getElementById('mbxKnobCalCss')) {
      var stCss = document.createElement('style');
      stCss.id = 'mbxKnobCalCss';
      stCss.textContent = '.mkc{display:flex;flex-direction:column;gap:4px;width:100%;box-sizing:border-box;font-family:Inter,system-ui,sans-serif}.mkc-r{display:flex;align-items:center;justify-content:space-between;gap:6px}.mkc-p{font-size:11px;font-weight:800;padding:5px 9px;border-radius:999px;background:rgba(14,165,233,.12);color:#0369a1;border:1px solid rgba(14,165,233,.32);white-space:nowrap}.mkc-z{min-height:40px;padding:5px 12px;border-radius:10px;border:1.5px solid #0284c7;background:#0284c7;color:#fff;font-size:11.5px;font-weight:800;cursor:pointer;white-space:nowrap}.mkc-h{font-size:10.5px;color:#475569;line-height:1.25;text-align:center}.mkc-ok{display:none;padding:5px 9px;border-radius:9px;border:1px solid rgba(16,185,129,.45);background:rgba(209,250,229,.92);color:#065f46;font-size:11px;font-weight:800}.mkc-e{display:none;padding:6px 9px;border-radius:9px;border:1px solid rgba(245,158,11,.55);background:rgba(254,243,199,.92);color:#78350f;font-size:11px;font-weight:700;line-height:1.3}';
      document.head.appendChild(stCss);
    }
    var wrap = document.createElement('div');
    wrap.className = 'mkc';
    wrap.setAttribute('data-knob-cal-bar', '1');
    wrap.innerHTML =
      '<div class="mkc-r">' +
        '<span data-knob-cal-readout="1" class="mkc-p">🧭 ' + formatClockAngle(savedInit.thetaDeg, cfg.lang) + '</span>' +
        '<button type="button" data-knob-cal-zero-btn="1" class="mkc-z">🎯 ' + (zh ? '对齐 12 点' : 'Align 12:00') + '</button>' +
      '</div>' +
      '<div class="mkc-h" data-knob-cal-hint="1">' + (zh ? '拖动旋钮或轻点「对齐 12 点」匹配指针方向' : 'Drag knob or tap Align 12:00 to match your dial') + '</div>' +
      '<div data-knob-cal-toast="1" class="mkc-ok"></div>' +
      '<div data-knob-cal-endstop="1" class="mkc-e">' + (zh ? '已到达端位。若指针偏移，请拖动旋钮或轻点「对齐 12 点」。' : 'Reached end-stop. Drag knob or tap Align 12:00 to re-align.') + '</div>';
    host.innerHTML = '';
    host.appendChild(wrap);
    var initSvg = getSvg();
    if (initSvg) {
      var initDial = _mbxGetRotaryEl(initSvg);
      if (initDial) {
        var initSt = _mbxEnsureKinState(initSvg, getKey(), modelId);
        _mbxApplyKnobDom(initSvg, initDial, initSt.thetaDeg, 1, false);
      }
    }

    var readoutEl = wrap.querySelector('[data-knob-cal-readout="1"]');
    var zeroBtn = wrap.querySelector('[data-knob-cal-zero-btn="1"]');
    var toastEl = wrap.querySelector('[data-knob-cal-toast="1"]');
    var endstopEl = wrap.querySelector('[data-knob-cal-endstop="1"]');

    var setGuideVisible = function (on) {
      var sv = getSvg();
      if (!sv) return;
      var g = sv.querySelector('[data-k0-cal-guide="1"]');
      if (g) g.setAttribute('opacity', on ? '0.78' : '0');
      if (on) sv.setAttribute('data-mbx-cal-guide-open', '1');
      else sv.removeAttribute('data-mbx-cal-guide-open');
    };

    var showToast = function (msg) {
      if (!toastEl) return;
      if (flashT) clearTimeout(flashT);
      toastEl.textContent = msg;
      toastEl.style.display = 'block';
      flashT = setTimeout(function () { if (toastEl) toastEl.style.display = 'none'; }, 2000);
    };

    var updateUi = function (info) {
      var sv = getSvg();
      var st = sv && sv.__mbxKinState ? sv.__mbxKinState : null;
      var saved = getKnobCalibration(getKey(), modelId);
      var deg = (info && info.thetaDeg !== undefined) ? info.thetaDeg : (st ? st.thetaDeg : saved.thetaDeg);
      if (readoutEl) readoutEl.textContent = '🧭 ' + formatClockAngle(deg, cfg.lang);
    };

    var bindDirectDrag = function () {
      if (dragCleanup) { dragCleanup(); dragCleanup = null; }
      var sv = getSvg();
      if (!sv) return;
      var dial = sv.querySelector('[data-rotary-dial="1"], [data-rotary-knob="cap"]');
      if (!dial) return;
      var down = false, dragged = false, x0 = 0, y0 = 0, suppressUntil = 0;
      var onDown = function (ev) {
        if (ev.button !== undefined && ev.button !== 0) return;
        down = true; dragged = false; x0 = ev.clientX; y0 = ev.clientY;
      };
      var onMove = function (ev) {
        if (!down) return;
        if (!dragged) {
          if (Math.hypot(ev.clientX - x0, ev.clientY - y0) <= 4) return;
          dragged = true;
          setGuideVisible(true);
        }
        ev.preventDefault();
        ev.stopPropagation();
        var r = dial.getBoundingClientRect();
        var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        var ang = Math.atan2(ev.clientY - cy, ev.clientX - cx) * 180 / Math.PI + 90;
        var res = setKnobAngle(sv, ang, { remoteKey: getKey(), persist: true });
        updateUi(res);
        if (typeof cfg.onChange === 'function') cfg.onChange(res);
      };
      var onUp = function () {
        if (!down) return;
        down = false;
        if (dragged) {
          dragged = false;
          suppressUntil = Date.now() + 200;
          setGuideVisible(false);
          if (endstopEl) endstopEl.style.display = 'none';
        }
      };
      var onClickCap = function (ev) {
        if (Date.now() < suppressUntil) { ev.preventDefault(); ev.stopPropagation(); }
      };
      dial.addEventListener('pointerdown', onDown, true);
      dial.addEventListener('click', onClickCap, true);
      window.addEventListener('pointermove', onMove, true);
      window.addEventListener('pointerup', onUp, true);
      dragCleanup = function () {
        dial.removeEventListener('pointerdown', onDown, true);
        dial.removeEventListener('click', onClickCap, true);
        window.removeEventListener('pointermove', onMove, true);
        window.removeEventListener('pointerup', onUp, true);
      };
    };

    var syncInitial = getSvg();
    if (syncInitial) {
      _mbxEnsureKinState(syncInitial, getKey(), modelId);
      if (Math.abs(savedInit.thetaDeg) > 0.1) {
        setKnobAngle(syncInitial, savedInit.thetaDeg, { remoteKey: getKey(), persist: false });
      }
    }
    bindDirectDrag();

    if (zeroBtn) zeroBtn.onclick = function () {
      var sv = getSvg();
      if (sv) {
        if (sv.__mbxKinState) {
          sv.__mbxKinState.armedZero = false;
          sv.__mbxKinState.calActive = false;
        }
        sv.removeAttribute('data-mbx-zero-armed');
        var res = setKnobAngle(sv, 0, { remoteKey: getKey(), persist: true, markZeroed: true });
        updateUi(res);
        if (typeof cfg.onChange === 'function') cfg.onChange(res);
      }
      if (endstopEl) endstopEl.style.display = 'none';
      showToast(zh ? '✅ 已对齐 12:00' : '✅ Aligned to 12:00');
    };

    return {
      update: updateUi,
      showEndStopDrift: function () { if (endstopEl) endstopEl.style.display = 'block'; },
      destroy: function () {
        if (flashT) clearTimeout(flashT);
        setGuideVisible(false);
        if (dragCleanup) { dragCleanup(); dragCleanup = null; }
      }
    };
  }

  root.MiBoxerLivePhysicalMirror = {
    attachLiveMirror: attachLiveMirror,
    applyPacket: applyLiveRfPacketToSvg,
    getModelMirrorSurfaces: getModelMirrorSurfaces,
    describeRfPacketHuman: describeRfPacketHuman,
    formatEventPill: formatEventPill,
    isRotaryModel: isRotaryModel,
    getRotaryDetentsPerRev: getRotaryDetentsPerRev,
    getRotaryDegPerStep: getRotaryDegPerStep,
    formatClockAngle: formatClockAngle,
    getKnobCalibration: getKnobCalibration,
    saveKnobCalibration: saveKnobCalibration,
    setKnobAngle: setKnobAngle,
    armKnobZero: armKnobZero,
    startHalfTurnScale: startHalfTurnScale,
    lockHalfTurnScale: lockHalfTurnScale,
    mountKnobCalibrationBar: mountKnobCalibrationBar
  };

  root.MiBoxerCatalog = {
    MODELS,
    FACTORY_MODELS,
    FACIA_ICONS,
    SLIDER_GRAPHICS,
    ROOM_PANEL_THEMES,
    FACIA_THEMES,
    FACIA_FONTS,
    FACIA_BG_GALLERY,
    STENCIL_DYNAMIC_THEMES,
    StencilArtEngine,
    CERTIFIED_REMOTE_PROFILES,
    EXCLUDED_SPI_MODELS,
    CERTIFIED_OPCODE_RULES,
    CERTIFIED_HARDWARE_PHYSICS: (typeof CERTIFIED_HARDWARE_PHYSICS !== "undefined" ? CERTIFIED_HARDWARE_PHYSICS : {}),
    MIBOXER_CUE_REGISTRY,
    MiBoxerCueEngine,
    MIBOXER_ROTARY_PROFILES,
    normalizeSceneActionMode,
    normalizeSceneOffMode,
    formatSceneOffLabel,
    buildSceneInactiveActions,
    createSmartSceneToggleEngine,
    normalizeSharedSurfaceSlotKey,
    resolveMultiZoneModelMeta,
    getMultiZoneZoneKind,
    isZoneUsingScenesCommonKnob,
    compileMultiZoneGroupAcceptMap,
    stampMultiZoneAcceptGroups,
    resolveMultiZoneSharedPad,
    applyContinuousSurfaceValue,
    resolveZoneRotaryPad,
    stepContinuousRotaryBinding,
    attachCircularRotaryTwist,
    getRotaryProfile: _getRotaryProfile,
    createVirtualRemoteStateMachine,
    mlrsSmartShortLabel,
    mlrsSyncK6DigitalDisplay,
    describeRfPacketHuman,
    applyLiveRfPacketToSvg,
    getModelMirrorSurfaces,
    LivePhysicalMirror: root.MiBoxerLivePhysicalMirror,
    getCertifiedProfile,
    getPcbFamilySiblings,
    isRfCertified,
    rankSniffCandidates,
    autoContrastInk: mlrsCatalogAutoContrastInk,
    resolveSliderTrackAutoColor: mlrsResolveSliderTrackAutoColor,
    buildDynamicFaciaArtwork,
    isStencilCapable,
    getStencilSupportTier,
    getPartialStencilZones,
    MODEL_ID_ALIASES,
    getModel,
    getStencilCapability,
    isStencilEditable,
    isCapacitiveFlatPanel,
    isSingleStickOnStencilReady,
    getStencilFitMode,
    getCutStickerSheet,
    renderCutStickerSheetSvg,
    resolveBaseModel,
    registerCustomModels,
    upsertCustomModel,
    syncCustomModelsFromHub,
    resolveBaseHardwareId,
    areModelsPhysicallyCompatible,
    getPhysicalDims,
    getPanelBlueprint,
    getSamplePresetsForModel,
    getModelHardwareTruth,
    renderCapacitiveStencilSvg,
    baseRenderModelSvg: _baseRenderModelSvg,
    renderModelSvg: renderStudioSvg
  };
})(typeof window !== 'undefined' ? window : globalThis);
})();
