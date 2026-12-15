/**
 * Claude 转发配置 API 路由
 * 管理全局 Claude Code 限制和会话绑定配置
 */

const express = require('express')
const { authenticateAdmin } = require('../../middleware/auth')
const claudeRelayConfigService = require('../../services/claudeRelayConfigService')
const requestDetailService = require('../../services/requestDetailService')
const logger = require('../../utils/logger')
const { withCode } = require('../../utils/errorCodes')

const router = express.Router()

/**
 * GET /admin/claude-relay-config
 * 获取 Claude 转发配置
 */
router.get('/claude-relay-config', authenticateAdmin, async (req, res) => {
  try {
    const config = await claudeRelayConfigService.getConfig()
    return res.json({
      success: true,
      config
    })
  } catch (error) {
    logger.error('❌ Failed to get Claude relay config:', error)
    return res.status(500).json({
      error: 'Failed to get configuration',
      message: error.message
    })
  }
})

/**
 * PUT /admin/claude-relay-config
 * 更新 Claude 转发配置
 */
router.put('/claude-relay-config', authenticateAdmin, async (req, res) => {
  try {
    const {
      claudeCodeOnlyEnabled,
      globalSessionBindingEnabled,
      sessionBindingErrorMessage,
      sessionBindingTtlDays,
      userMessageQueueEnabled,
      userMessageQueueDelayMs,
      userMessageQueueTimeoutMs,
      concurrentRequestQueueEnabled,
      concurrentRequestQueueMaxSize,
      concurrentRequestQueueMaxSizeMultiplier,
      concurrentRequestQueueTimeoutMs,
      requestDetailCaptureEnabled,
      requestDetailRetentionHours,
      requestDetailBodyPreviewEnabled,
      purgeRequestDetailBodySnapshots
    } = req.body

    // 验证输入
    if (claudeCodeOnlyEnabled !== undefined && typeof claudeCodeOnlyEnabled !== 'boolean') {
      return res.status(400).json(
        withCode({ error: 'claudeCodeOnlyEnabled must be a boolean' }, 'FIELD_MUST_BE_BOOLEAN', {
          field: 'claudeCodeOnlyEnabled'
        })
      )
    }

    if (
      globalSessionBindingEnabled !== undefined &&
      typeof globalSessionBindingEnabled !== 'boolean'
    ) {
      return res
        .status(400)
        .json(
          withCode(
            { error: 'globalSessionBindingEnabled must be a boolean' },
            'FIELD_MUST_BE_BOOLEAN',
            { field: 'globalSessionBindingEnabled' }
          )
        )
    }

    if (sessionBindingErrorMessage !== undefined) {
      if (typeof sessionBindingErrorMessage !== 'string') {
        return res
          .status(400)
          .json(
            withCode(
              { error: 'sessionBindingErrorMessage must be a string' },
              'FIELD_MUST_BE_STRING',
              { field: 'sessionBindingErrorMessage' }
            )
          )
      }
      if (sessionBindingErrorMessage.length > 500) {
        return res
          .status(400)
          .json(
            withCode(
              { error: 'sessionBindingErrorMessage must be less than 500 characters' },
              'FIELD_TOO_LONG',
              { field: 'sessionBindingErrorMessage', max: 500 }
            )
          )
      }
    }

    if (sessionBindingTtlDays !== undefined) {
      if (
        typeof sessionBindingTtlDays !== 'number' ||
        sessionBindingTtlDays < 1 ||
        sessionBindingTtlDays > 365
      ) {
        return res
          .status(400)
          .json(
            withCode(
              { error: 'sessionBindingTtlDays must be a number between 1 and 365' },
              'FIELD_NUMBER_OUT_OF_RANGE',
              { field: 'sessionBindingTtlDays', min: 1, max: 365 }
            )
          )
      }
    }

    // 验证用户消息队列配置
    if (userMessageQueueEnabled !== undefined && typeof userMessageQueueEnabled !== 'boolean') {
      return res
        .status(400)
        .json(
          withCode(
            { error: 'userMessageQueueEnabled must be a boolean' },
            'FIELD_MUST_BE_BOOLEAN',
            { field: 'userMessageQueueEnabled' }
          )
        )
    }

    if (userMessageQueueDelayMs !== undefined) {
      if (
        typeof userMessageQueueDelayMs !== 'number' ||
        userMessageQueueDelayMs < 0 ||
        userMessageQueueDelayMs > 10000
      ) {
        return res
          .status(400)
          .json(
            withCode(
              { error: 'userMessageQueueDelayMs must be a number between 0 and 10000' },
              'FIELD_NUMBER_OUT_OF_RANGE',
              { field: 'userMessageQueueDelayMs', min: 0, max: 10000 }
            )
          )
      }
    }

    if (userMessageQueueTimeoutMs !== undefined) {
      if (
        typeof userMessageQueueTimeoutMs !== 'number' ||
        userMessageQueueTimeoutMs < 1000 ||
        userMessageQueueTimeoutMs > 300000
      ) {
        return res
          .status(400)
          .json(
            withCode(
              { error: 'userMessageQueueTimeoutMs must be a number between 1000 and 300000' },
              'FIELD_NUMBER_OUT_OF_RANGE',
              { field: 'userMessageQueueTimeoutMs', min: 1000, max: 300000 }
            )
          )
      }
    }

    // 验证并发请求排队配置
    if (
      concurrentRequestQueueEnabled !== undefined &&
      typeof concurrentRequestQueueEnabled !== 'boolean'
    ) {
      return res
        .status(400)
        .json(
          withCode(
            { error: 'concurrentRequestQueueEnabled must be a boolean' },
            'FIELD_MUST_BE_BOOLEAN',
            { field: 'concurrentRequestQueueEnabled' }
          )
        )
    }

    if (concurrentRequestQueueMaxSize !== undefined) {
      if (
        typeof concurrentRequestQueueMaxSize !== 'number' ||
        !Number.isInteger(concurrentRequestQueueMaxSize) ||
        concurrentRequestQueueMaxSize < 1 ||
        concurrentRequestQueueMaxSize > 100
      ) {
        return res
          .status(400)
          .json(
            withCode(
              { error: 'concurrentRequestQueueMaxSize must be an integer between 1 and 100' },
              'FIELD_INTEGER_OUT_OF_RANGE',
              { field: 'concurrentRequestQueueMaxSize', min: 1, max: 100 }
            )
          )
      }
    }

    if (concurrentRequestQueueMaxSizeMultiplier !== undefined) {
      // 使用 Number.isFinite() 同时排除 NaN、Infinity、-Infinity 和非数字类型
      if (
        !Number.isFinite(concurrentRequestQueueMaxSizeMultiplier) ||
        concurrentRequestQueueMaxSizeMultiplier < 0 ||
        concurrentRequestQueueMaxSizeMultiplier > 10
      ) {
        return res.status(400).json(
          withCode(
            {
              error:
                'concurrentRequestQueueMaxSizeMultiplier must be a finite number between 0 and 10'
            },
            'FIELD_NUMBER_OUT_OF_RANGE',
            { field: 'concurrentRequestQueueMaxSizeMultiplier', min: 0, max: 10 }
          )
        )
      }
    }

    if (concurrentRequestQueueTimeoutMs !== undefined) {
      if (
        typeof concurrentRequestQueueTimeoutMs !== 'number' ||
        !Number.isInteger(concurrentRequestQueueTimeoutMs) ||
        concurrentRequestQueueTimeoutMs < 5000 ||
        concurrentRequestQueueTimeoutMs > 300000
      ) {
        return res.status(400).json(
          withCode(
            {
              error:
                'concurrentRequestQueueTimeoutMs must be an integer between 5000 and 300000 (5 seconds to 5 minutes)'
            },
            'FIELD_INTEGER_OUT_OF_RANGE',
            { field: 'concurrentRequestQueueTimeoutMs', min: 5000, max: 300000 }
          )
        )
      }
    }

    if (
      requestDetailCaptureEnabled !== undefined &&
      typeof requestDetailCaptureEnabled !== 'boolean'
    ) {
      return res
        .status(400)
        .json(
          withCode(
            { error: 'requestDetailCaptureEnabled must be a boolean' },
            'FIELD_MUST_BE_BOOLEAN',
            { field: 'requestDetailCaptureEnabled' }
          )
        )
    }

    if (requestDetailRetentionHours !== undefined) {
      if (
        typeof requestDetailRetentionHours !== 'number' ||
        !Number.isInteger(requestDetailRetentionHours) ||
        requestDetailRetentionHours < 1 ||
        requestDetailRetentionHours > 720
      ) {
        return res
          .status(400)
          .json(
            withCode(
              { error: 'requestDetailRetentionHours must be an integer between 1 and 720' },
              'FIELD_INTEGER_OUT_OF_RANGE',
              { field: 'requestDetailRetentionHours', min: 1, max: 720 }
            )
          )
      }
    }

    if (
      requestDetailBodyPreviewEnabled !== undefined &&
      typeof requestDetailBodyPreviewEnabled !== 'boolean'
    ) {
      return res
        .status(400)
        .json(
          withCode(
            { error: 'requestDetailBodyPreviewEnabled must be a boolean' },
            'FIELD_MUST_BE_BOOLEAN',
            { field: 'requestDetailBodyPreviewEnabled' }
          )
        )
    }

    if (
      purgeRequestDetailBodySnapshots !== undefined &&
      typeof purgeRequestDetailBodySnapshots !== 'boolean'
    ) {
      return res
        .status(400)
        .json(
          withCode(
            { error: 'purgeRequestDetailBodySnapshots must be a boolean' },
            'FIELD_MUST_BE_BOOLEAN',
            { field: 'purgeRequestDetailBodySnapshots' }
          )
        )
    }

    const updateData = {}
    if (claudeCodeOnlyEnabled !== undefined) {
      updateData.claudeCodeOnlyEnabled = claudeCodeOnlyEnabled
    }
    if (globalSessionBindingEnabled !== undefined) {
      updateData.globalSessionBindingEnabled = globalSessionBindingEnabled
    }
    if (sessionBindingErrorMessage !== undefined) {
      updateData.sessionBindingErrorMessage = sessionBindingErrorMessage
    }
    if (sessionBindingTtlDays !== undefined) {
      updateData.sessionBindingTtlDays = sessionBindingTtlDays
    }
    if (userMessageQueueEnabled !== undefined) {
      updateData.userMessageQueueEnabled = userMessageQueueEnabled
    }
    if (userMessageQueueDelayMs !== undefined) {
      updateData.userMessageQueueDelayMs = userMessageQueueDelayMs
    }
    if (userMessageQueueTimeoutMs !== undefined) {
      updateData.userMessageQueueTimeoutMs = userMessageQueueTimeoutMs
    }
    if (concurrentRequestQueueEnabled !== undefined) {
      updateData.concurrentRequestQueueEnabled = concurrentRequestQueueEnabled
    }
    if (concurrentRequestQueueMaxSize !== undefined) {
      updateData.concurrentRequestQueueMaxSize = concurrentRequestQueueMaxSize
    }
    if (concurrentRequestQueueMaxSizeMultiplier !== undefined) {
      updateData.concurrentRequestQueueMaxSizeMultiplier = concurrentRequestQueueMaxSizeMultiplier
    }
    if (concurrentRequestQueueTimeoutMs !== undefined) {
      updateData.concurrentRequestQueueTimeoutMs = concurrentRequestQueueTimeoutMs
    }
    if (requestDetailCaptureEnabled !== undefined) {
      updateData.requestDetailCaptureEnabled = requestDetailCaptureEnabled
    }
    if (requestDetailRetentionHours !== undefined) {
      updateData.requestDetailRetentionHours = requestDetailRetentionHours
    }
    if (requestDetailBodyPreviewEnabled !== undefined) {
      updateData.requestDetailBodyPreviewEnabled = requestDetailBodyPreviewEnabled
    }

    const updatedConfig = await claudeRelayConfigService.updateConfig(
      updateData,
      req.admin?.username || 'unknown'
    )

    let warning = null
    let requestDetailBodyPreviewPurge = null
    if (requestDetailBodyPreviewEnabled === false && purgeRequestDetailBodySnapshots === true) {
      try {
        requestDetailBodyPreviewPurge = await requestDetailService.purgeRequestBodySnapshots()
      } catch (purgeError) {
        logger.error('❌ Failed to purge request body previews after config update:', purgeError)
        warning = `配置已保存，但历史请求体预览清理失败：${purgeError.message}`
      }
    }

    if (
      requestDetailBodyPreviewEnabled !== undefined ||
      purgeRequestDetailBodySnapshots !== undefined
    ) {
      logger.info('🧾 Request body preview config updated', {
        requestDetailBodyPreviewEnabled:
          requestDetailBodyPreviewEnabled !== undefined
            ? requestDetailBodyPreviewEnabled
            : updatedConfig.requestDetailBodyPreviewEnabled,
        purgeRequestDetailBodySnapshots: purgeRequestDetailBodySnapshots === true,
        purgedSnapshots:
          requestDetailBodyPreviewPurge?.updatedRecords ??
          requestDetailBodyPreviewPurge?.matchedRecords
      })
    }

    return res.json({
      success: true,
      message: 'Configuration updated successfully',
      config: updatedConfig,
      warning,
      requestDetailBodyPreviewPurge
    })
  } catch (error) {
    logger.error('❌ Failed to update Claude relay config:', error)
    return res.status(500).json({
      error: 'Failed to update configuration',
      message: error.message
    })
  }
})

/**
 * GET /admin/claude-relay-config/session-bindings
 * 获取会话绑定统计
 */
router.get('/claude-relay-config/session-bindings', authenticateAdmin, async (req, res) => {
  try {
    const stats = await claudeRelayConfigService.getSessionBindingStats()
    return res.json({
      success: true,
      data: stats
    })
  } catch (error) {
    logger.error('❌ Failed to get session binding stats:', error)
    return res.status(500).json({
      error: 'Failed to get session binding statistics',
      message: error.message
    })
  }
})

module.exports = router
