# Git Repository Cleanup Guide

## Summary
Your repository has been successfully cleaned up! The size was reduced from **199.79 MiB to 629.75 KiB** by removing large files from git history.

## What Was Done

1. **Updated `.gitignore`** to exclude:
   - Build artifacts (`build/`, `dist/`, `*.exe`, etc.)
   - Large media files (`*.jpg`, `*.png`, `public/maps/`, etc.)
   - Log files and temporary files
   - Node modules
   - Database files

2. **Removed large files from git history**:
   - `public/js/triangulation/raw_track_log.txt` (1.17 GB)
   - `public/js/triangulation/summaryBogey.jsonl` (7.3 MB)
   - `log.txt` (5.3 MB)

3. **Cleaned up git references** and ran garbage collection

## Next Steps

### 1. Review Your Changes
```powershell
git status
```

### 2. Add and Commit Your Updated .gitignore
```powershell
git add .gitignore
git commit -m "Update .gitignore to exclude large files and build artifacts"
```

### 3. Force Push to Remote (⚠️ Important)
Since we rewrote git history, you'll need to force push:
```powershell
git push --force origin main
```

**Warning**: Force pushing rewrites history on the remote. Make sure:
- You're the only one working on this repository, OR
- You coordinate with your team before force pushing

### 4. Alternative: Push to a New Branch First
If you want to be safe, push to a new branch first:
```powershell
git push origin main:main-cleaned
```

## Important Notes

### Files That Are Now Ignored
The following will NOT be tracked by git:
- All JPG/PNG images in `public/maps/` and `build/public/maps/`
- Executable files (`*.exe`, `*.dll`, etc.)
- Build directories (`build/`, `dist/`, `pkg/`)
- Log files (`*.log`, `*.txt` except config files)
- Node modules

### If You Need to Track Large Files
If you need to track large files (like maps or assets), consider:
1. **Git LFS (Large File Storage)**: For files that need version control
   ```powershell
   git lfs install
   git lfs track "*.jpg"
   git lfs track "public/maps/**"
   ```

2. **External Storage**: Store large files in cloud storage (S3, Azure Blob, etc.) and reference them

3. **Separate Repository**: Keep large assets in a separate repository

## Repository Size
- **Before**: 199.79 MiB
- **After**: 629.75 KiB
- **Reduction**: ~99.7% smaller!

## Troubleshooting

If you encounter issues pushing:
1. Make sure you have push permissions
2. Check if the remote repository has size limits
3. Verify your internet connection for large pushes

If you need to restore the large files (they're still in your working directory if not deleted):
- They just won't be tracked by git anymore
- Add them to `.gitignore` to prevent accidental commits

