CI_COMMIT_REF_NAME ?= local
ACR_REGISTRY ?= craisee.azurecr.io

docker_tags = $(CI_COMMIT_REF_NAME)
docker_tags := $(shell echo '$(docker_tags)' | sed 's|/|-|g')
ifeq ($(docker_tags),master)
docker_tags := latest master
endif
image_urls = $(docker_tags:%=$(ACR_REGISTRY):%)
image_urls_euw = $(docker_tags:%=$(ACR_REGISTRY_EUW):%)

login:
	docker login -u "$$ACR_USER" -p "$$ACR_PASSWORD" $$ACR_REGISTRY

login-euw:
	docker login -u "$$ACR_USER_EUW" -p "$$ACR_PASSWORD_EUW" $$ACR_REGISTRY_EUW

build:
	docker build $(image_urls:%=-t %) $(image_urls_euw:%=-t %) --build-arg=BUILD_ENVIRONMENT=production -f "${FOLDER}/Dockerfile" .

push:
	for tag in $(image_urls); do docker push $$tag; done

push-euw:
	for tag in $(image_urls_euw); do docker push $$tag; done

ci: login login-euw build push push-euw
