# Heatmap Images

Place heatmap images in this directory to be used by the application.

## Deployment Instructions

After deployment, heatmap images should be mounted as a volume to the Docker container at:
`/app/dist/heatmap/heatmap-backdrop.png`

Example Docker run command with volume mount:
```
docker run -v /path/to/your/heatmap/images/heatmap-backdrop.png:/app/dist/heatmap/heatmap-backdrop.png your-image-name
```

## Important Notes

- The main heatmap backdrop should be named `heatmap-backdrop.png`
- This file is required for the heatmap visualization to display correctly