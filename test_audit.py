import os
import math

print("=== CHECKING WORKSPACE ASSETS & SCRIPTS ===")
required_files = [
    'index.html', 'style.css', 'script.js', 'three-scene.js', 
    'dice-cup.js', 'dice-factory.js', 'dice-physics.js', 
    'dice-animation.js', 'sound-manager.js', 'shake-controller.js',
    'strings.json', 'vendor/three.min.js', 'vendor/cannon-es.global.js'
]

all_found = True
for f in required_files:
    exists = os.path.isfile(f)
    status = "EXISTS" if exists else "MISSING"
    print(f"File {f}: {status}")
    if not exists:
        all_found = False

print("\n=== GEOMETRY & PROPORTIONS AUDIT ===")
dice_size = 1.25
num_dice = 6
cup_h = 4.8
r_in_bottom = 2.65
r_out_bottom = 3.0
r_in_top = 2.05
r_out_top = 2.4

cup_floor_area = math.pi * (r_in_bottom ** 2)
dice_footprint = num_dice * (dice_size ** 2)
packing_ratio = dice_footprint / cup_floor_area

print(f"Dice size: {dice_size} x {dice_size} x {dice_size}")
print(f"Cup inner bottom diameter: {r_in_bottom * 2:.2f} (radius {r_in_bottom})")
print(f"Cup inner top diameter: {r_in_top * 2:.2f} (radius {r_in_top})")
print(f"Cup height: {cup_h:.2f}")
print(f"Cup floor area: {cup_floor_area:.2f} sq units")
print(f"Six dice total footprint area: {dice_footprint:.2f} sq units")
print(f"Packing fraction on floor: {packing_ratio * 100:.1f}%")
print(f"Free floor clearance: {100 - packing_ratio * 100:.1f}%")
print(f"Two dice stacked height: {dice_size * 2:.2f} units vs Cup height: {cup_h:.2f} units (Clearance: {cup_h - dice_size * 2:.2f} units)")

max_dice_extent = 0.95 + (dice_size * math.sqrt(2) / 2)
print(f"Max radial extent of resting dice cluster: {max_dice_extent:.2f} units")
print(f"Cup inner wall at bottom: {r_in_bottom:.2f} units (Radial clearance: {r_in_bottom - max_dice_extent:.2f} units)")

print("\n=== JAVASCRIPT BRACKET BALANCING CHECK ===")
js_files = ['sound-manager.js', 'dice-cup.js', 'dice-physics.js', 'dice-animation.js', 'dice-factory.js', 'three-scene.js', 'shake-controller.js', 'script.js']
all_balanced = True
for jf in js_files:
    with open(jf, 'r', encoding='utf-8') as file:
        content = file.read()
    b_curly = content.count('{') - content.count('}')
    b_paren = content.count('(') - content.count(')')
    b_sq = content.count('[') - content.count(']')
    print(f"{jf}: curly balance={b_curly}, paren balance={b_paren}, square balance={b_sq}")
    if b_curly != 0 or b_paren != 0 or b_sq != 0:
        all_balanced = False

print("\n=== SCRIPT INCLUSION ORDER CHECK (index.html) ===")
with open('index.html', 'r', encoding='utf-8') as file:
    html = file.read()

scripts_in_order = [
    'vendor/three.min.js',
    'vendor/cannon-es.global.js',
    'sound-manager.js',
    'three-scene.js',
    'dice-factory.js',
    'dice-cup.js',
    'dice-animation.js',
    'dice-physics.js',
    'shake-controller.js',
    'script.js'
]

last_idx = -1
order_ok = True
for s in scripts_in_order:
    idx = html.find(s)
    if idx == -1:
        print(f"Script missing from HTML: {s}")
        order_ok = False
    elif idx < last_idx:
        print(f"Script out of order: {s}")
        order_ok = False
    else:
        last_idx = idx

print(f"All scripts included in correct dependency order: {order_ok}")
print(f"\nAUDIT VERIFICATION STATUS: {'SUCCESS' if (all_found and all_balanced and order_ok) else 'FAILED'}")

