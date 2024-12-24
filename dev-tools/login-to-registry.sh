# login to the eu registry
az login --service-principal --username 447911b7-613f-4642-a113-11998bd2aefc --password {password} --tenant 568d42aa-e517-489a-b9f5-6db09151bc86
az account set --subscription AI.SEE
az acr login -n craisee