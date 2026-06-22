# Customer Logos

Place your customer logo files in this directory to be used by the application.

## Deployment Instructions

After deployment, the light theme customer logo should be mounted as a volume to the Docker container at:
`/app/dist/customerLogos/logo.png`

Example Docker run command with volume mount:
```
docker run -v /path/to/your/logo.png:/app/dist/customerLogos/logo.png your-image-name
```

Dark theme can use a separate optional logo by adding the `-dark` postfix before the file extension:
`/app/dist/customerLogos/logo-dark.png`

Example Docker run command with both logo variants:
```
docker run \
  -v /path/to/your/logo.png:/app/dist/customerLogos/logo.png \
  -v /path/to/your/logo-dark.png:/app/dist/customerLogos/logo-dark.png \
  your-image-name
```

## Important Notes

- The light theme logo file must be named `logo.png`
- The dark theme logo file is optional and must be named `logo-dark.png`
- The light theme logo path remains `/customerLogos/logo.png`
- The dark theme logo path is derived by adding `-dark` before the file extension
- If `logo-dark.png` is not available, the application falls back to `logo.png`
- If no custom logo is provided, the application falls back to the built-in logo
