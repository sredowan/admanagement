import os
import zipfile

def make_zip():
    base_dir = os.path.dirname(os.path.abspath(__file__))
    deploy_dir = os.path.join(base_dir, "deploy")
    zip_dest = os.path.abspath(os.path.join(base_dir, "..", "deploy.zip"))
    repo_zip_dest = os.path.join(base_dir, "deploy.zip")

    for target in [zip_dest, repo_zip_dest]:
        with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED) as zipf:
            for root, dirs, files in os.walk(deploy_dir):
                for file in files:
                    full_path = os.path.join(root, file)
                    rel_path = os.path.relpath(full_path, deploy_dir)
                    # Forward slashes ensure Linux compatibility
                    arcname = rel_path.replace("\\", "/")
                    zipf.write(full_path, arcname=arcname)
                    print(f"Added: {arcname}")

        print(f"Successfully generated: {target}")

if __name__ == "__main__":
    make_zip()
