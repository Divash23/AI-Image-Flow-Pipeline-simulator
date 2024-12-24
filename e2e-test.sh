#!/bin/bash


# exit on errors
set -e

export NODE_ENV=e2e
# curl -X POST -H "Content-Type: application/json" -d "{\"componentId\": \"$(date +%s)\"}" http://localhost:3051
# echo " ...Sent componentId"
# sleep 1

inputFolder="./mocked-images"

folderName="images"

letters=("A" "B" "C" "D" "E" "F" "G" "H" "I" "J" "K" "L" "M" "N" "O" "P" "Q" "R" "S" "T" "U" "V" "W" "X" "Y" "Z")
fileNames=()
for ((i = 0; i < 25; i++)); do
  letter="${letters[i]}"
  fileName="test${letter}_1_20231221.jpg"

  fileNames+=("${folderName}|${fileName}")
done

originalFiles=("${inputFolder}/"*)
for fileName in "${fileNames[@]}"; do
  folderName="${fileName%%|*}"
  newFileName="${fileName#*|}"

  rand=$((RANDOM%2))
  echo "${originalFiles[rand]}" "${folderName}/${newFileName}"
  cp "${originalFiles[0]}" "${folderName}/${newFileName}"
done

echo "File generation completed!"