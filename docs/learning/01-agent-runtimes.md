# Runtime ownership

A runtime controls dispatch, retries and tool exposure. A hook that intercepts normal text may miss earlier media processing. In src/channel.ts and src/core.ts one owner check and paid gate cover both paths. This costs custom transport maintenance but avoids two pollers competing for updates.

Exercise: trace an unauthorized voice update in test.ts. Where could a second client bypass metering? Which [OpenClaw message hook](https://docs.openclaw.ai/plugins/hooks/messages) would you evaluate and what would prove its coverage?
