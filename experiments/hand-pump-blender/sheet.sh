# sheet.sh dir cols width files...
d=$1;c=$2;w=$3;shift 3; i=(); n=0; for f in $@; do i+=(-i $d/$(printf %05d $f).jpg); n=$((n+1)); done
r=$(((n+c-1)/c)); s=""; for k in $(seq 0 $((n-1))); do s="$s[$k:v]scale=$w:-2[v$k];"; done; l=""; for k in $(seq 0 $((n-1))); do l="$l[v$k]"; done
lay=""; h=$((w*16/9)); for k in $(seq 0 $((n-1))); do lay="$lay$((k%c*w))_$((k/c*h))|"; done
ffmpeg -v error -y ${i[@]} -filter_complex "$s${l}xstack=inputs=$n:layout=${lay%|}:fill=black" -frames:v 1 sheet.jpg
