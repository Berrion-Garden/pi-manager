Rake::Task["tailwindcss:build"].enhance do
  source = Rails.root.join("app/assets/builds/tailwind.css")
  target_dir = Rails.root.join("app/assets/builds/tailwind")
  target = target_dir.join("application.css")
  FileUtils.mkdir_p(target_dir)
  FileUtils.cp(source, target)
end
