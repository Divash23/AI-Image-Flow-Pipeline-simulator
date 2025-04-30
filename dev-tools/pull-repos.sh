#!/bin/bash

# Array of repository URLs
repos=(
    "git@git.elunic.software:ai.see/line-operator/modular-software-toolkit/customer/handtmann/handtmann-ai-see-assist-backend.git"
    "git@git.elunic.software:ai.see/line-operator/modular-software-toolkit/customer/handtmann/handtmann-post-processor.git"
    "git@git.elunic.software:ai.see/line-operator/modular-software-toolkit/customer/handtmann/handtmann-file-watcher.git"
    "git@git.elunic.software:ai.see/line-operator/modular-software-toolkit/customer/handtmann/handtmann-uploader.git"
    "git@git.elunic.software:ai.see/line-operator/modular-software-toolkit/customer/handtmann/handtmann-engine-vision-connector.git"
    "git@git.elunic.software:ai.see/line-operator/modular-software-toolkit/customer/handtmann/handtmann-result-router.git"
    "git@git.elunic.software:ai.see/line-operator/modular-software-toolkit/customer/handtmann/handtmann-image-saver.git"
    "git@git.elunic.software:ai.see/line-operator/modular-software-toolkit/customer/handtmann/handtmann-ai-see-assist-frontend-2-0.git"
)

# Function to extract repository name from URL
get_repo_name() {
    echo "$1" | sed 's/.*\/\([^/]*\)\.git/\1/'
}

# Create _repos directory if it doesn't exist
mkdir -p ./_repos

# Change to _repos directory
cd ./_repos

# Loop through repositories
for repo in "${repos[@]}"; do
    repo_name=$(get_repo_name "$repo")
    
    if [ -d "$repo_name" ]; then
        echo "Updating existing repository: $repo_name"
        cd "$repo_name"
        git pull
        cd ..
    else
        echo "Cloning new repository: $repo_name"
        git clone "$repo"
    fi
done

# Change back to the original directory
cd ..

echo "All repositories have been pulled or cloned into ./_repos folder."