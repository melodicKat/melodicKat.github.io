# frozen_string_literal: true

# Personal values are supplied by GitHub Actions at build time. This keeps the
# values out of the Git repository; values rendered into the static site remain
# publicly visible to site visitors.
module PrivateSiteConfig
  module_function

  def env_value(name)
    ENV.fetch(name, '').strip
  end

  def profile_urls
    {
      'hack_the_box' => env_value('HTB_PROFILE_URL'),
      'linkedin' => env_value('LINKEDIN_PROFILE_URL'),
      'osint' => env_value('OSINT_PROFILE_URL'),
      'tryhackme' => env_value('TRYHACKME_PROFILE_URL')
    }.reject { |_key, value| value.empty? }
  end
end

Jekyll::Hooks.register :site, :after_init do |site|
  owner_name = PrivateSiteConfig.env_value('SITE_OWNER_NAME')
  public_alias = PrivateSiteConfig.env_value('PUBLIC_ALIAS')
  contact_email = PrivateSiteConfig.env_value('CONTACT_EMAIL')

  site.config['social'] ||= {}
  site.config['social']['name'] = owner_name unless owner_name.empty?
  site.config['social']['email'] = contact_email unless contact_email.empty?
  site.config['title'] = public_alias unless public_alias.empty?
  site.config['description'] = "A personal blog by #{owner_name}, documenting explorations in cybersecurity, reverse engineering, low-level systems and occasional fiction writing." unless owner_name.empty?
  site.config['private_profiles'] = PrivateSiteConfig.profile_urls
end

Jekyll::Hooks.register :site, :post_read do |site|
  linkedin_url = PrivateSiteConfig.env_value('LINKEDIN_PROFILE_URL')
  next if linkedin_url.empty? || !site.data['contact'].is_a?(Array)

  site.data['contact'].reject! { |entry| entry['type'] == 'linkedin' }
  site.data['contact'] << {
    'type' => 'linkedin',
    'icon' => 'fab fa-linkedin',
    'url' => linkedin_url
  }
end
