#!/usr/bin/env python3
import glob
import os

os.chdir(os.path.dirname(os.path.abspath(__file__)))

# Define all corrupted patterns and their fixes
replacements = {
    'ðŸŎ"': '🎓',  # graduation cap
    'âš ï¸': '⚠️',  # warning
    "ðŸ'°": '💰',  # money bag
    'â†'': '→',  # right arrow
    'ðŸ"‹': '📋',  # clipboard
    'âœ"': '✔',  # check
    "â—'": '●',  # circle
    'ðŸ"': '🔍',  # magnifying glass
    'âœ…': '✅',  # check mark
    'ðŸ–¨': '🖨',  # printer
    'ðŸ§®': '💼',  # briefcase
    "ðŸ'¥": '👥',  # people
    'Â·': '·',  # middle dot
}

# Process all HTML files
for html_file in sorted(glob.glob('*.html')):
    try:
        with open(html_file, 'r', encoding='utf-8', errors='replace') as f:
            content = f.read()

        original = content
        for corrupt, fixed in replacements.items():
            content = content.replace(corrupt, fixed)

        if content != original:
            with open(html_file, 'w', encoding='utf-8') as f:
                f.write(content)
            print(f"✓ Fixed {html_file}")
        else:
            print(f"  Clean: {html_file}")
    except Exception as e:
        print(f"✗ Error in {html_file}: {e}")

print("\nDone!")
