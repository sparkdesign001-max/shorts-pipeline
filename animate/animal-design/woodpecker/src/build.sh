#!/bin/bash
cd "$(dirname "$0")" && cat w1a.js w1b.js w1c.js w2.js w3_bird.js ${PARTS:-w4_sets.js w5_frame.js} > ../scene.html && echo '</script></body></html>' >> ../scene.html
